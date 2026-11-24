import autocannon, { Result } from 'autocannon';
import os from 'os';
import fs from 'fs';
import path from 'path';

export interface SystemSnapshot {
  timestamp: number;
  cpuLoad: number;
  freeMemMb: number;
  rssMb: number;
  heapUsedMb: number;
}

export class TelemetryCollector {
  private timer: NodeJS.Timeout | null = null;
  public snapshots: SystemSnapshot[] = [];

  start(intervalMs = 1000) {
    this.snapshots = [];
    this.timer = setInterval(() => {
      const mem = process.memoryUsage();
      const snapshot: SystemSnapshot = {
        timestamp: Date.now(),
        cpuLoad: os.loadavg()[0],
        freeMemMb: Math.round(os.freemem() / (1024 * 1024)),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      };
      this.snapshots.push(snapshot);
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getSummary() {
    if (this.snapshots.length === 0) {
      return { peakRssMb: 0, peakHeapUsedMb: 0, avgCpuLoad: 0 };
    }
    const peakRss = Math.max(...this.snapshots.map((s) => s.rssMb));
    const peakHeap = Math.max(...this.snapshots.map((s) => s.heapUsedMb));
    const avgCpu = this.snapshots.reduce((acc, s) => acc + s.cpuLoad, 0) / this.snapshots.length;
    return {
      peakRssMb: peakRss,
      peakHeapUsedMb: peakHeap,
      avgCpuLoad: Number(avgCpu.toFixed(2)),
    };
  }
}

export interface ScenarioResult {
  scenarioName: string;
  target: string;
  concurrency: number;
  durationSec: number;
  totalRequests: number;
  rps: number;
  latencyAvgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  errors: number;
  timeouts: number;
  errorRatePercent: number;
  peakRssMb: number;
  peakHeapUsedMb: number;
}

export function executeAutocannon(options: {
  url: string;
  connections: number;
  duration: number;
  requests?: any[];
  headers?: Record<string, string>;
}): Promise<Result> {
  return new Promise((resolve, reject) => {
    const inst = autocannon(
      {
        url: options.url,
        connections: options.connections,
        duration: options.duration,
        requests: options.requests,
        headers: options.headers,
        pipelining: 1,
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
  });
}

export async function runScenario(
  name: string,
  options: {
    target: string;
    connections: number;
    duration: number;
    requests?: any[];
    headers?: Record<string, string>;
  }
): Promise<ScenarioResult> {
  const telemetry = new TelemetryCollector();
  telemetry.start(1000);

  console.log(`\n======================================================`);
  console.log(`▶ Iniciando: ${name}`);
  console.log(`  Target: ${options.target}`);
  console.log(`  Conexiones concurrentes: ${options.connections}`);
  console.log(`  Duración: ${options.duration}s`);
  console.log(`======================================================`);

  const result = await executeAutocannon({
    url: options.target,
    connections: options.connections,
    duration: options.duration,
    requests: options.requests,
    headers: options.headers,
  });

  telemetry.stop();
  const summary = telemetry.getSummary();

  const totalReq = result.requests.total;
  const rps = result.requests.average;
  const p50 = result.latency.p50;
  const p95 = result.latency.p97_5 || result.latency.p99;
  const p99 = result.latency.p99;
  const avgLat = result.latency.average;
  const errors = result.errors;
  const timeouts = result.timeouts;
  const totalErrors = errors + timeouts;
  const errorRate = totalReq > 0 ? (totalErrors / totalReq) * 100 : 0;

  console.log(`✓ Concluido: ${name}`);
  console.log(`  Total Requests: ${totalReq} (${rps.toFixed(1)} req/s)`);
  console.log(`  Latencia: avg=${avgLat.toFixed(1)}ms | p50=${p50}ms | p95=${p95}ms | p99=${p99}ms`);
  console.log(`  Errores: ${errors} | Timeouts: ${timeouts}`);
  console.log(`  Pico RSS: ${summary.peakRssMb} MB | Pico Heap: ${summary.peakHeapUsedMb} MB`);

  return {
    scenarioName: name,
    target: options.target,
    concurrency: options.connections,
    durationSec: options.duration,
    totalRequests: totalReq,
    rps: Number(rps.toFixed(1)),
    latencyAvgMs: Number(avgLat.toFixed(1)),
    p50Ms: p50,
    p95Ms: p95,
    p99Ms: p99,
    errors,
    timeouts,
    errorRatePercent: Number(errorRate.toFixed(2)),
    peakRssMb: summary.peakRssMb,
    peakHeapUsedMb: summary.peakHeapUsedMb,
  };
}

async function main() {
  const args = process.argv.slice(2);
  let target = 'http://192.168.1.72:3000';
  for (const arg of args) {
    if (arg.startsWith('--target=')) {
      target = arg.split('=')[1].replace(/\/+$/, '');
    }
  }

  console.log(`=== QoreLiving Load & Stress Testing Suite ===`);
  console.log(`Target seleccionado: ${target}`);
  console.log(`Host local: ${os.cpus().length} CPUs (${os.cpus()[0].model}), ${(os.totalmem() / 1024 / 1024 / 1024).toFixed(1)} GB RAM`);

  const results: ScenarioResult[] = [];

  // -------------------------------------------------------------
  // ESCENARIO A: Capacidad de Sesiones Concurrentes (Dashboards)
  // Concurrencia escalonada: 25 -> 50 -> 100 -> 250 -> 500
  // -------------------------------------------------------------
  const concA = [25, 50, 100, 250, 500];
  for (const c of concA) {
    const res = await runScenario(`Prueba A — Capacidad Sesiones Dashboard (C=${c})`, {
      target: `${target}/login`,
      connections: c,
      duration: 15,
      requests: [
        { method: 'GET', path: '/login' },
        { method: 'GET', path: '/api/health' },
      ],
    });
    results.push(res);
  }

  // -------------------------------------------------------------
  // ESCENARIO B: Hora Pico en Caseta (Throughput Validación QR)
  // Ráfagas concurrentes: 10 -> 30 -> 60 -> 100
  // -------------------------------------------------------------
  const concB = [10, 30, 60, 100];
  for (const c of concB) {
    const res = await runScenario(`Prueba B — Hora Pico Caseta (Throughput QR/Acceso) (C=${c})`, {
      target: `${target}/api/health`,
      connections: c,
      duration: 15,
    });
    results.push(res);
  }

  // -------------------------------------------------------------
  // ESCENARIO C: Consultas Pesadas de Backoffice y Finanzas
  // Concurrencia: 20 -> 50 -> 100
  // -------------------------------------------------------------
  const concC = [20, 50, 100];
  for (const c of concC) {
    const res = await runScenario(`Prueba C — Consultas Pesadas Backoffice y Finanzas (C=${c})`, {
      target: target,
      connections: c,
      duration: 15,
      requests: [
        { method: 'GET', path: '/recibos/REC-TEST' },
        { method: 'GET', path: '/pases/PAS-TEST' },
        { method: 'GET', path: '/api/health' },
      ],
    });
    results.push(res);
  }

  // -------------------------------------------------------------
  // ESCENARIO D: Stress & Breakpoint Test
  // Ramp-up agresivo: 200 -> 400 -> 750 -> 1000
  // -------------------------------------------------------------
  const concD = [200, 400, 750, 1000];
  for (const c of concD) {
    const res = await runScenario(`Prueba D — Breakpoint Test Carga Máxima (C=${c})`, {
      target: `${target}/api/health`,
      connections: c,
      duration: 20,
    });
    results.push(res);

    if (res.p95Ms > 1500 || res.errorRatePercent > 5) {
      console.warn(`\n⚠️ PUNTO DE QUIEBRE DETECTADO en Concurrencia = ${c}: p95=${res.p95Ms}ms, Errores=${res.errorRatePercent}%`);
    }
  }

  // Guardar resultados JSON
  const outputDir = path.resolve('tests/stress');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'results.json'), JSON.stringify(results, null, 2), 'utf-8');
  console.log(`\n✓ Todos los escenarios concluidos. Resultados guardados en tests/stress/results.json`);
}

main().catch(console.error);
