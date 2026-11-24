import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeScannedQrPayload } from '../src/modules/access-control/qr-utils';

describe('QR Payload Normalization Suite', () => {
  it('should normalize raw JWT tokens', () => {
    const rawJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.do_not_care';
    assert.strictEqual(normalizeScannedQrPayload(rawJwt), rawJwt);
  });

  it('should normalize stringified JSON payloads containing token', () => {
    const jsonStr = JSON.stringify({ token: 'jwt_mock_token_123', type: 'RESIDENT' });
    assert.strictEqual(normalizeScannedQrPayload(jsonStr), 'jwt_mock_token_123');
  });

  it('should normalize stringified JSON payloads containing passId or code', () => {
    const jsonPass = JSON.stringify({ passId: '550e8400-e29b-41d4-a716-446655440000' });
    assert.strictEqual(normalizeScannedQrPayload(jsonPass), '550e8400-e29b-41d4-a716-446655440000');

    const jsonCode = JSON.stringify({ code: 'VISITOR_ABC_123' });
    assert.strictEqual(normalizeScannedQrPayload(jsonCode), 'VISITOR_ABC_123');
  });

  it('should extract token from full URLs with query parameter t or token', () => {
    const url1 = 'https://qoreliving.app/scan?t=sample_jwt_token_xyz';
    assert.strictEqual(normalizeScannedQrPayload(url1), 'sample_jwt_token_xyz');

    const url2 = 'https://qoreliving.app/pases/verify?token=sample_jwt_token_abc';
    assert.strictEqual(normalizeScannedQrPayload(url2), 'sample_jwt_token_abc');
  });

  it('should extract passId from URL path /pases/[id]', () => {
    const passUrl = 'https://qoreliving.app/pases/550e8400-e29b-41d4-a716-446655440000';
    assert.strictEqual(normalizeScannedQrPayload(passUrl), '550e8400-e29b-41d4-a716-446655440000');
  });

  it('should trim and preserve plain UUIDs and house numbers', () => {
    const uuid = ' 550e8400-e29b-41d4-a716-446655440000 ';
    assert.strictEqual(normalizeScannedQrPayload(uuid), '550e8400-e29b-41d4-a716-446655440000');

    const house = ' Casa 01 ';
    assert.strictEqual(normalizeScannedQrPayload(house), 'Casa 01');
  });
});
