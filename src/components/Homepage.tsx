import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AppView, BriefProject } from '../types/briefaura';
import {
  AuraMascot,
  LogoMark,
  PIXEL_IMAGES,
  PixelHeroStack,
  PixelStepIcon,
} from './PixelArt';

interface HomepageProps {
  onNavigate: (view: AppView) => void;
  projects: BriefProject[];
  onOpenProject: (project: BriefProject, targetView?: AppView) => void;
}

interface GridBlock {
  num: string;
  title: string;
  label: string;
  description: string;
  image: string;
  bgColor: string;
  targetView: AppView;
  alt: string;
  spanClass: string;
  imgHeightClass: string;
}

const GRID_BLOCKS: GridBlock[] = [
  {
    num: '01',
    title: 'BRIEF DETECTIVE',
    label: '01 / BRIEF DETECTIVE',
    description: "Uncover what's actually being requested.",
    image: PIXEL_IMAGES.detective,
    bgColor: '#B8DC00',
    targetView: 'detective',
    alt: 'Pixel art detective examining scattered project documents with a magnifying glass on a lime green background',
    spanClass: 'lg:col-span-5',
    imgHeightClass: 'h-[260px] sm:h-[300px] lg:h-[340px]',
  },
  {
    num: '03',
    title: 'INTENT MAPPING',
    label: '03 / INTENT MAPPING',
    description: 'Understand the idea behind the words.',
    image: PIXEL_IMAGES.intentMap,
    bgColor: '#1668FA',
    targetView: 'intent-map',
    alt: 'Isometric pixel art studio workspace with connected idea boards, documents, and team members on an electric blue background',
    spanClass: 'lg:col-span-7',
    imgHeightClass: 'h-[260px] sm:h-[300px] lg:h-[340px]',
  },
  {
    num: '02',
    title: 'SMART INTERVIEW',
    label: '02 / SMART INTERVIEW',
    description: 'Ask the questions nobody thought to ask.',
    image: PIXEL_IMAGES.interview,
    bgColor: '#FF8800',
    targetView: 'interview',
    alt: 'Pixel character typing at a retro desktop computer surrounded by question and checkmark speech bubbles on an orange background',
    spanClass: 'lg:col-span-6',
    imgHeightClass: 'h-[260px] sm:h-[310px] lg:h-[350px]',
  },
  {
    num: '04',
    title: 'WHAT-IF LAB',
    label: '04 / WHAT-IF LAB',
    description: 'Explore different project possibilities.',
    image: PIXEL_IMAGES.whatIf,
    bgColor: '#FF67B1',
    targetView: 'what-if',
    alt: 'Pixel explorer standing at a three-way branching crossroads leading to a rocket, workbench, and castle on a hot pink background',
    spanClass: 'lg:col-span-6',
    imgHeightClass: 'h-[260px] sm:h-[310px] lg:h-[350px]',
  },
  {
    num: '05',
    title: 'ALIGNMENT',
    label: '05 / ALIGNMENT',
    description: 'Make sure everyone is on the same page.',
    image: PIXEL_IMAGES.alignment,
    bgColor: '#FFD932',
    targetView: 'alignment',
    alt: 'Two pixel characters sitting across a studio desk discussing documents with a heart handshake bubble on a sunny yellow background',
    spanClass: 'lg:col-span-7',
    imgHeightClass: 'h-[260px] sm:h-[300px] lg:h-[340px]',
  },
  {
    num: '06',
    title: 'PROJECT BLUEPRINT',
    label: '06 / PROJECT BLUEPRINT',
    description: 'Turn everything into a clear project plan.',
    image: PIXEL_IMAGES.blueprint,
    bgColor: '#BFF5F7',
    targetView: 'blueprint',
    alt: 'Pixel character working on a laptop beside a rolled blueprint scroll and checked document on a soft cyan background',
    spanClass: 'lg:col-span-5',
    imgHeightClass: 'h-[260px] sm:h-[300px] lg:h-[340px]',
  },
];

export const Homepage: React.FC<HomepageProps> = ({
  onNavigate,
  projects,
  onOpenProject,
}) => {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col">
      {/* Top Branding Header (White Canvas + Pixel Logo Left + Tagline Right) */}
      <header className="w-full bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left group cursor-pointer focus-visible:outline-2"
          >
            <LogoMark className="w-9 h-9 sm:w-12 sm:h-12 transition-transform group-hover:-translate-y-0.5" />
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[24px] sm:text-[34px] lg:text-[42px] leading-none tracking-tight text-[#111111] whitespace-nowrap">
                BRIEFAURA
              </span>
              <span
                className="inline-block w-3 h-7 sm:w-4 sm:h-9 bg-[#F52232] animate-pixel-blink"
                aria-hidden="true"
              />
            </div>
          </button>

          <p className="font-pixel text-[9px] sm:text-[10px] leading-relaxed tracking-wider text-[#111111] md:text-right">
            FROM MESSY IDEAS TO CLEAR PROJECTS.
          </p>
        </div>

        {/* Full-Width Black Horizontal Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="w-full bg-[#111111] text-white border-y-2 border-[#111111]"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-y-2 min-h-[46px]">
            <div className="flex items-center overflow-x-auto no-scrollbar">
              {[
                { label: 'HOME', action: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
                { label: 'PROJECTS', action: () => onNavigate('dashboard') },
                { label: 'FEATURES', action: () => scrollTo('features') },
                { label: 'HOW IT WORKS', action: () => scrollTo('how-it-works') },
                { label: 'ABOUT', action: () => scrollTo('about') },
              ].map((item, idx) => (
                <React.Fragment key={item.label}>
                  {idx > 0 && (
                    <span className="text-neutral-600 select-none text-xs px-1" aria-hidden="true">
                      |
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={item.action}
                    className="px-2.5 sm:px-3.5 py-3 font-pixel text-[9px] sm:text-[10px] tracking-wider whitespace-nowrap shrink-0 text-white hover:bg-[#FFE45E] hover:text-[#111111] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-3 shrink-0 py-1.5">
              <div className="flex items-center gap-2 font-pixel text-[9px] text-[#A6D900] whitespace-nowrap">
                <span className="inline-block w-2.5 h-2.5 bg-[#A6D900]" aria-hidden="true" />
                <span>AI READY</span>
              </div>
            </div>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-8">
              <p className="font-pixel text-[9px] sm:text-[10px] text-[#397BFF] tracking-wider mb-4">
                YOUR AI PROJECT CLARIFICATION STUDIO
              </p>

              <h1
                className="font-pixel text-[24px] sm:text-[34px] lg:text-[44px] leading-[1.28] text-[#111111] mb-5"
                style={{ textWrap: 'balance' }}
              >
                GOOD IDEAS.
                <br />
                CLEAR REQUIREMENTS.
              </h1>

              <p className="text-[16px] sm:text-[18px] leading-relaxed text-[#333333] max-w-[60ch] mb-7">
                Your project doesn&apos;t need to be perfectly explained. BriefAura helps you
                discover what&apos;s missing—uncovering assumptions, blind spots, and conflicts
                before a single line of code is written.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('new-project')}
                  className="pixel-btn bg-[#FFE45E] text-[#111111] px-5 py-3.5 font-pixel text-[10px] sm:text-[11px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
                >
                  <span>START A PROJECT</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollTo('features')}
                  className="pixel-btn bg-white text-[#111111] px-5 py-3.5 font-pixel text-[10px] sm:text-[11px] hover:bg-[#111111] hover:text-white whitespace-nowrap cursor-pointer"
                >
                  EXPLORE FEATURES
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-center lg:justify-end">
              <div className="relative bg-[#FAF9F5] pixel-border pixel-shadow p-6 sm:p-7 flex flex-col items-center">
                <PixelHeroStack className="w-[210px] sm:w-[240px] h-auto" />
                <div className="mt-3 w-full border-t-2 border-[#111111] pt-2.5 flex items-center justify-between font-pixel text-[8px] text-[#111111]">
                  <span>RAW IDEA</span>
                  <span className="text-[#F52232]">→</span>
                  <span>BLUEPRINT</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Retro color bar strip */}
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-6 h-2.5 pixel-border" aria-hidden="true">
            <div className="bg-[#A6D900]" />
            <div className="bg-[#FF8500]" />
            <div className="bg-[#397BFF]" />
            <div className="bg-[#FF70B5]" />
            <div className="bg-[#FFE45E]" />
            <div className="bg-[#C8F4F9]" />
          </div>
        </div>

        {/* Centerpiece 6-Block Asymmetrical Pixel Art Grid */}
        <section
          id="features"
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <p className="font-pixel text-[9px] text-[#F52232] mb-2">FEATURE GALLERY</p>
              <h2 className="font-pixel text-[18px] sm:text-[22px] text-[#111111]">
                SIX CLARITY MODULES
              </h2>
            </div>
            <p className="text-sm text-[#444444]">
              Click any illustration to open that workspace module.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 lg:gap-6">
            {GRID_BLOCKS.map((block) => (
              <button
                key={block.num}
                type="button"
                onClick={() => onNavigate(block.targetView)}
                className={`${block.spanClass} group text-left pixel-border pixel-shadow pixel-card-hover bg-white flex flex-col overflow-hidden cursor-pointer`}
              >
                <div
                  className={`w-full ${block.imgHeightClass} flex items-center justify-center overflow-hidden border-b-2 border-[#111111] relative`}
                  style={{ backgroundColor: block.bgColor }}
                >
                  <img
                    src={block.image}
                    alt={block.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain pixel-crisp transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4 sm:p-5 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <p className="font-pixel text-[10px] sm:text-[11px] text-[#111111] mb-1.5">
                      {block.label}
                    </p>
                    <p className="text-[14px] text-[#333333] leading-snug">
                      {block.description}
                    </p>
                  </div>
                  <span className="font-pixel text-[9px] text-[#111111] shrink-0 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    OPEN
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* How It Works — Horizontal 3-Step Strip */}
        <section
          id="how-it-works"
          className="bg-[#FAF9F5] border-y-2 border-[#111111] py-14 lg:py-16"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <p className="font-pixel text-[9px] text-[#397BFF] mb-2">WORKFLOW</p>
              <h2 className="font-pixel text-[18px] sm:text-[22px] text-[#111111]">
                HOW IT WORKS
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: 1 as const,
                  code: '01 — DROP YOUR IDEA',
                  desc: 'Submit your vague project description, rough voice transcript, or attach early client docs.',
                  accent: '#FFE45E',
                },
                {
                  step: 2 as const,
                  code: '02 — LET AI INVESTIGATE',
                  desc: 'BriefAura extracts confirmed facts, inferred assumptions, missing gaps, and asks targeted questions.',
                  accent: '#A6D900',
                },
                {
                  step: 3 as const,
                  code: '03 — GET YOUR BLUEPRINT',
                  desc: 'Receive a structured, editable, development-ready project brief you can export straight to PDF.',
                  accent: '#C8F4F9',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-white pixel-border pixel-shadow p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <PixelStepIcon step={item.step} className="w-12 h-12" />
                      <span
                        className="w-4 h-4 pixel-border"
                        style={{ backgroundColor: item.accent }}
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="font-pixel text-[11px] sm:text-[12px] leading-relaxed text-[#111111] mb-3">
                      {item.code}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#333333]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Recent Saved Projects Quick Strip (only shown if user has projects) */}
        {projects.length > 0 && (
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-14">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-pixel text-[14px] sm:text-[16px] text-[#111111]">
                SAVED PROJECTS ({projects.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="font-pixel text-[9px] text-[#397BFF] hover:underline cursor-pointer"
              >
                VIEW ALL →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {projects.slice(0, 3).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProject(p, 'detective')}
                  className="text-left bg-white pixel-border pixel-shadow-sm p-4 hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                >
                  <div className="font-bold text-[15px] text-[#111111] truncate mb-1">
                    {p.title}
                  </div>
                  <div className="text-xs text-[#555555] line-clamp-2 mb-3">
                    {p.executiveTakeaway || p.rawDescription}
                  </div>
                  <div className="flex items-center justify-between font-mono-tech text-[11px] text-[#111111]">
                    <span>{p.requirements.length} reqs</span>
                    <span>{p.status.replace('_', ' ')}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* About BriefAura + AURA Mascot */}
        <section
          id="about"
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16"
        >
          <div className="pixel-border pixel-shadow bg-white p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-3 flex flex-col items-center justify-center bg-[#A6D900] pixel-border p-6">
              <AuraMascot className="w-24 h-24 sm:w-28 sm:h-28" />
              <span className="mt-3 font-pixel text-[10px] text-[#111111]">
                MEET AURA
              </span>
            </div>

            <div className="md:col-span-9">
              <p className="font-pixel text-[9px] text-[#FF8500] mb-2">ABOUT BRIEFAURA</p>
              <h2 className="font-pixel text-[16px] sm:text-[20px] leading-relaxed text-[#111111] mb-4">
                BUILT FOR BUILDERS &amp; CLIENTS WHO HATE VAGUE SPECS.
              </h2>
              <p className="text-[15px] leading-relaxed text-[#333333] max-w-[66ch] mb-6">
                Most software projects stumble before sprint one—not because of bad code,
                but because unspoken assumptions hide inside three-sentence briefs. BriefAura
                pairs a playful retro pixel studio with Gemini AI analysis so teams can surface
                ambiguities, compare trade-offs, align expectations, and export a clean PDF
                blueprint in minutes.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('new-project')}
                  className="pixel-btn bg-[#111111] text-white px-5 py-3 font-pixel text-[10px] hover:bg-[#397BFF] cursor-pointer"
                >
                  LAUNCH WORKSPACE
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="pixel-btn bg-white text-[#111111] px-5 py-3 font-pixel text-[10px] hover:bg-[#FFE45E] cursor-pointer"
                >
                  OPEN DASHBOARD
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Retro Minimal Footer */}
      <footer className="bg-[#111111] text-white border-t-2 border-[#111111]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="w-2.5 h-2.5 bg-[#A6D900]" />
              <span className="w-2.5 h-2.5 bg-[#FF8500]" />
              <span className="w-2.5 h-2.5 bg-[#397BFF]" />
              <span className="w-2.5 h-2.5 bg-[#FF70B5]" />
              <span className="w-2.5 h-2.5 bg-[#FFE45E]" />
            </div>
            <span className="font-pixel text-[9px] tracking-wider">
              BRIEFAURA STUDIO © {new Date().getFullYear()}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-pixel text-[8px] text-neutral-300">
            <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-[#FFE45E] cursor-pointer">
              DASHBOARD
            </button>
            <button type="button" onClick={() => onNavigate('new-project')} className="hover:text-[#FFE45E] cursor-pointer">
              NEW PROJECT
            </button>
            <button type="button" onClick={() => onNavigate('history')} className="hover:text-[#FFE45E] cursor-pointer">
              HISTORY
            </button>
            <button type="button" onClick={() => onNavigate('settings')} className="hover:text-[#FFE45E] cursor-pointer">
              SETTINGS
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
