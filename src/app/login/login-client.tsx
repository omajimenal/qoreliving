'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { User, Lock, Eye, EyeOff, ShieldCheck, Sparkles, ChevronDown } from 'lucide-react';
import { QoreLogo } from '@/components/ui/qore-logo';
import { loginAction, demoLoginAction } from '@/modules/auth/actions';

interface Slide {
  image: string;
  title: string;
  description: string;
}

const slides: Slide[] = [
  {
    image: '/images/carousel/slide-1.jpg',
    title: 'Comunidad y control inteligente',
    description: 'Gestión condominal, finanzas transparentes y convivencia vecinal desde una sola experiencia.',
  },
  {
    image: '/images/carousel/slide-2.jpg',
    title: 'Amenidades y Casa Club',
    description: 'Reserva albercas, canchas y salones con reglas de aforo claras y confirmación inmediata.',
  },
  {
    image: '/images/carousel/slide-3.jpg',
    title: 'Accesos y seguridad en caseta',
    description: 'Carnet QR dinámico para residentes, pre-registro de visitas y validación de paquetería con PIN.',
  },
  {
    image: '/images/carousel/slide-4.jpg',
    title: 'Finanzas y recibos auditados',
    description: 'Historial inmutable, folios oficiales en cada aportación y semáforo de solvencia en tiempo real.',
  },
  {
    image: '/images/carousel/slide-5.jpg',
    title: 'Entorno residencial exclusivo',
    description: 'Espacios seguros y armoniosos diseñados para elevar la calidad de vida de tu familia.',
  },
];

interface LoginClientProps {
  isForbidden?: boolean;
  errorMessage?: string;
  demos: readonly (readonly [string, string, string])[];
  showDemoSection?: boolean;
}

export function LoginClient({ isForbidden, errorMessage, demos, showDemoSection = false }: LoginClientProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showDemos, setShowDemos] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-advance slides every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  // Asegura restablecer el estado de carga si el servidor devuelve un error vía props
  useEffect(() => {
    if (errorMessage || isForbidden) {
      setIsSubmitting(false);
    }
  }, [errorMessage, isForbidden]);

  // Manejo de envío con try/finally para no bloquear el botón
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);

    try {
      await loginAction(formData);
    } catch (error) {
      console.error('Error al procesar el inicio de sesión:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Shared Form Component for DRY code
  const renderFormContent = (isMobile: boolean) => (
    <>
      {/* Alert 403 Forbidden */}
      {isForbidden && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 shadow-xs"
        >
          <div className="flex items-center gap-2 font-bold text-amber-800">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Acceso Restringido (403)</span>
          </div>
          <p className="mt-1 text-amber-800/90 leading-relaxed text-[11px] sm:text-xs">
            Tu usuario no cuenta con privilegios para esta sección. Por favor selecciona las credenciales correspondientes.
          </p>
        </div>
      )}

      {/* Alert Error Message (Server / DB / Timeout) */}
      {errorMessage && !isForbidden && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 shadow-xs"
        >
          <div className="flex items-center gap-2 font-bold text-rose-800">
            <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Aviso del Sistema</span>
          </div>
          <p className="mt-1 text-rose-800/90 leading-relaxed text-[11px] sm:text-xs">
            {errorMessage}
          </p>
        </div>
      )}

      {/* Main Credentials Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 sm:space-y-5"
      >
        {/* User / Email Field */}
        <div>
          <label
            htmlFor={isMobile ? 'mobile-email' : 'desktop-email'}
            className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            USUARIO (@EMPRESA O CORREO) <span className="text-rose-500">*</span>
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3.5 text-slate-400 pointer-events-none">
              <User className="w-4 h-4" />
            </div>
            <input
              id={isMobile ? 'mobile-email' : 'desktop-email'}
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="residente@qoreliving.com"
              className="w-full pl-11 pr-4 py-3 text-base md:text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 transition-all shadow-xs min-h-[44px]"
            />
          </div>
        </div>

        {/* Password Field */}
        <div>
          <label
            htmlFor={isMobile ? 'mobile-password' : 'desktop-password'}
            className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            CONTRASEÑA <span className="text-rose-500">*</span>
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3.5 text-slate-400 pointer-events-none">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id={isMobile ? 'mobile-password' : 'desktop-password'}
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full pl-11 pr-11 py-3 text-base md:text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 transition-all shadow-xs min-h-[44px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              className="absolute right-2 p-2 text-slate-400 hover:text-slate-600 focus:outline-none rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Primary Action Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 px-4 bg-[#00875a] hover:bg-[#00734c] active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-2 min-h-[46px] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed mt-2"
        >
          {isSubmitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Iniciando sesión...</span>
            </>
          ) : (
            <span>Entrar a Qore Living</span>
          )}
        </button>
      </form>

      {/* Demo Quick Access Accordion */}
      {showDemoSection && (
        <div className="mt-6 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowDemos(!showDemos)}
            className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#00875a]" />
              <span>Acceso Rápido de Prueba (Demo)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${showDemos ? 'rotate-180' : ''
                }`}
            />
          </button>

          {showDemos && (
            <div className="mt-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 animate-in fade-in duration-200">
              <p className="text-[11px] text-slate-500 mb-2 px-0.5">
                Selecciona un perfil preconfigurado para ingresar sin ingresar contraseña manual:
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {demos.map(([label, email, role]) => (
                  <form action={demoLoginAction} key={email} className="w-full">
                    <input type="hidden" name="demoEmail" value={email} />
                    <input type="hidden" name="demoRole" value={role} />
                    <button
                      type="submit"
                      className="w-full text-left px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-900 transition-all font-medium truncate min-h-[40px] flex items-center"
                    >
                      {label}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen w-full bg-slate-900">
      {/* ========================================================= */}
      {/* 1. MOBILE LAYOUT (< lg): Matches Qore Medical Mobile Image */}
      {/* ========================================================= */}
      <div className="flex flex-col min-h-screen lg:hidden bg-slate-950 relative">
        {/* Top Header Background with Residential Image */}
        <div className="relative h-[36vh] min-h-[240px] max-h-[320px] w-full overflow-hidden flex flex-col items-center justify-center p-6 text-center select-none">
          <Image
            src={slides[currentSlide].image}
            alt="Qore Living Residencial"
            fill
            priority
            className="object-cover scale-105 transition-all duration-1000 ease-out"
          />
          {/* Dark Overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/55 to-black/85 backdrop-blur-[1px]" />

          {/* Centered Mobile Logo & Kicker */}
          <div className="relative z-10 flex flex-col items-center justify-center">
            <QoreLogo variant="light" size="md" layout="vertical" />
            <span className="text-white/90 text-[10px] font-bold tracking-[0.28em] uppercase mt-2.5 drop-shadow-md">
              Q O R E &nbsp; L I V I N G
            </span>
          </div>
        </div>

        {/* Bottom White Card Sheet with rounded top */}
        <div className="relative -mt-8 rounded-t-[36px] bg-white px-6 pt-7 pb-8 sm:px-8 shadow-[0_-12px_35px_rgba(0,0,0,0.22)] flex-1 flex flex-col justify-between">
          <div className="w-full">
            {/* Header: Bienvenido */}
            <div className="mb-6">
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                Bienvenido
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 font-normal leading-relaxed">
                Ingresa tus credenciales para operar tu comunidad, amenidades y accesos.
              </p>
            </div>

            {/* Mobile Form */}
            {renderFormContent(true)}
          </div>

          {/* Mobile Footer */}
          <footer className="text-center text-xs text-slate-500 pt-6 pb-2 select-none">
            <p>
              © 2026 Qore Systems. Todos los derechos reservados a{' '}
              <a
                href="https://ojial.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0066cc] hover:underline"
              >
                OJIAL Consulting
              </a>
            </p>
          </footer>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. DESKTOP LAYOUT (>= lg): Premium 50/50 Split Carousel  */}
      {/* ========================================================= */}
      <div className="hidden lg:grid lg:grid-cols-2 min-h-screen w-full bg-white">
        {/* Left Carousel Column */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-slate-950 text-white p-10 xl:p-14 min-h-screen select-none">
          {/* Background Images with Crossfade */}
          {slides.map((slide, index) => (
            <div
              key={slide.image}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${index === currentSlide ? 'opacity-100 z-0' : 'opacity-0 -z-10'
                }`}
            >
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={index === 0}
                className="object-cover scale-105 transition-transform duration-10000 ease-out"
              />
            </div>
          ))}

          {/* Cinematic Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/30 z-10 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/20 z-10 pointer-events-none" />

          {/* Top Branding Header */}
          <div className="relative z-20 flex items-center">
            <QoreLogo variant="light" size="sm" layout="horizontal" />
          </div>

          {/* Bottom Slide Content & Indicators */}
          <div className="relative z-20 max-w-xl">
            <div className="min-h-[140px] flex flex-col justify-end">
              <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-white drop-shadow-md leading-tight">
                {slides[currentSlide].title}
              </h2>
              <p className="mt-3 text-sm xl:text-base text-slate-200/95 font-normal leading-relaxed drop-shadow">
                {slides[currentSlide].description}
              </p>
            </div>

            {/* Carousel Indicators */}
            <div className="mt-8 flex items-center gap-2">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Ver diapositiva ${idx + 1}`}
                  className={`transition-all duration-300 rounded-full h-2 min-h-[8px] ${idx === currentSlide
                      ? 'w-8 bg-[#00875a]'
                      : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Desktop Form Column */}
        <div className="flex flex-col justify-between min-h-screen p-8 sm:p-12 lg:p-12 xl:p-16 bg-white max-w-xl mx-auto w-full">
          {/* Top Spacer */}
          <div className="w-full" />

          {/* Form Container */}
          <div className="w-full my-auto py-6">
            {/* Centered Desktop Brand Logo & Headers */}
            <div className="flex flex-col items-center justify-center text-center">
              <QoreLogo variant="dark" size="lg" layout="vertical" />

              <div className="mt-4">
                <span className="text-[#00875a] text-[11px] font-bold tracking-[0.26em] uppercase">
                  Q O R E &nbsp; L I V I N G
                </span>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Acceso residencial
                </h1>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase tracking-[0.18em] mt-2">
                  ADMINISTRADORES, RESIDENTES Y SEGURIDAD
                </p>
              </div>
            </div>

            {/* Desktop Form */}
            <div className="mt-8">
              {renderFormContent(false)}
            </div>
          </div>

          {/* Desktop Footer */}
          <footer className="text-center text-xs text-slate-500 pt-6 pb-2 select-none">
            <p>
              © 2026 Qore Systems. Todos los derechos reservados a{' '}
              <a
                href="https://ojial.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0066cc] hover:underline hover:text-[#0052a3] transition-colors"
              >
                OJIAL Consulting
              </a>
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}