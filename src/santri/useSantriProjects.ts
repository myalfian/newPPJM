import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { STEM_PROJECTS, type StemRubrikRow } from '../pages/smart-jm/stemProjects';
import type { TugasItem, TugasSubmission } from './SantriContext';
import type { PresentationSlide, SantriProjectItem } from './projectPresentationTypes';

export const DEFAULT_PRESENTATION_RUBRIK: StemRubrikRow[] = [
  {
    id: 'pr-1',
    aspek: 'Penguasaan Materi',
    kriteria: 'Ketepatan menjelaskan konsep sains/teknologi di balik proyek',
    skor1: 'Membaca penuh',
    skor2: 'Cukup paham',
    skor3: 'Paham & runtut',
    skor4: 'Sangat menguasai',
  },
  {
    id: 'pr-2',
    aspek: 'Visual & Slide Deck',
    kriteria: 'Kerapian slide, keterbacaan teks, diagram, dan foto dokumentasi',
    skor1: 'Kurang rapi',
    skor2: 'Cukup jelas',
    skor3: 'Rapi & informatif',
    skor4: 'Sangat menarik',
  },
  {
    id: 'pr-3',
    aspek: 'Demo Prototipe',
    kriteria: 'Keberhasilan demonstrasi hasil proyek dan data uji coba',
    skor1: 'Belum berjalan',
    skor2: 'Berjalan sebagian',
    skor3: 'Berjalan baik',
    skor4: 'Optimal & terukur',
  },
  {
    id: 'pr-4',
    aspek: 'Komunikasi & Adab',
    kriteria: 'Kejelasan vokal, kekompakan tim, dan ketepatan waktu (3–5 menit)',
    skor1: 'Kurang kompak',
    skor2: 'Cukup jelas',
    skor3: 'Kompak & santun',
    skor4: 'Percaya diri & teladan',
  },
];

const CUSTOM_SLIDES_KEY_PREFIX = 'ppjm_santri_project_slides_';

export function readLocalCustomSlides(projectId: string): PresentationSlide[] | null {
  try {
    const raw = localStorage.getItem(`${CUSTOM_SLIDES_KEY_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLocalCustomSlides(projectId: string, slides: PresentationSlide[]): void {
  try {
    localStorage.setItem(`${CUSTOM_SLIDES_KEY_PREFIX}${projectId}`, JSON.stringify(slides));
  } catch {
    // ignore storage quota
  }
}

/**
 * Builds rich, varied WYSIWYG slides for projects that do not yet have a custom slides[] payload in DB.
 * Each slide has its own intentional layout, background, typography, blocks, animation, and duration.
 */
function buildRichProjectSlides(
  projectKey: string,
  title: string,
  category: string,
  summary: string,
  thumbnail: string,
  teamLabel: string,
  mentor: string,
  specs?: Record<string, unknown> | null
): PresentationSlide[] {
  const isCodeProject =
    title.toLowerCase().includes('aplikasi') ||
    title.toLowerCase().includes('coding') ||
    title.toLowerCase().includes('arduino') ||
    title.toLowerCase().includes('iot') ||
    category.toLowerCase().includes('aplikasi') ||
    category.toLowerCase().includes('iot');

  const specEntries =
    specs && typeof specs === 'object'
      ? Object.entries(specs)
          .filter(([k]) => k !== 'slides')
          .slice(0, 4)
      : [];

  const slides: PresentationSlide[] = [
    // Slide 1: Deep Navy/Emerald Gradient Cover (image-right)
    {
      id: `${projectKey}-s1`,
      tag: 'Slide 01 • Sampul Presentasi',
      layout: 'image-right',
      background: {
        type: 'gradient',
        gradient: 'linear-gradient(135deg, #0D223A 0%, #1E3A5F 48%, #115E59 100%)',
      },
      style: {
        textColor: '#FFFFFF',
        mutedColor: 'rgba(226, 232, 240, 0.85)',
        accentColor: '#F0C24B',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        alignment: 'left',
      },
      transition: 'fade-scale',
      duration: 7,
      speakerNotes:
        'Buka presentasi dengan salam, perkenalkan tim penyaji, lalu jelaskan secara singkat latar belakang mengapa proyek ini penting bagi pesantren.',
      blocks: [
        {
          id: `${projectKey}-s1-h`,
          type: 'heading',
          level: 1,
          content: title,
          column: 'left',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.4 },
        },
        {
          id: `${projectKey}-s1-t`,
          type: 'text',
          content: summary,
          column: 'left',
          animation: { type: 'fade', delay: 0.16, duration: 0.38 },
        },
        {
          id: `${projectKey}-s1-list`,
          type: 'list',
          column: 'left',
          items: [
            `Bidang: ${category}`,
            `Penyaji: ${teamLabel}`,
            `Pembimbing: ${mentor}`,
          ],
          animation: { type: 'slide-up', delay: 0.25, duration: 0.4, stagger: 0.07 },
        },
        {
          id: `${projectKey}-s1-img`,
          type: 'image',
          url: thumbnail,
          alt: title,
          objectFit: 'contain',
          caption: 'Dokumentasi Prototipe Proyek',
          column: 'right',
          style: {
            borderRadius: '16px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
          },
          animation: { type: 'zoom', delay: 0.18, duration: 0.45 },
        },
      ],
    },

    // Slide 2: Crisp Warm Cream Editorial Two-Column (Rumusan Masalah & Spesifikasi)
    {
      id: `${projectKey}-s2`,
      tag: 'Slide 02 • Analisis Masalah & Spesifikasi',
      layout: 'two-column',
      background: {
        type: 'solid',
        color: '#FAF8F5',
      },
      style: {
        textColor: '#0F172A',
        mutedColor: '#475569',
        accentColor: '#1E3A5F',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        cardBackground: '#FFFFFF',
        cardBorder: '1px solid #E2E8F0',
        borderRadius: '14px',
      },
      transition: 'slide',
      duration: 8,
      speakerNotes:
        'Bandingkan sisi kiri (masalah & tujuan) dengan sisi kanan (komponen utama atau spesifikasi teknis) agar audiens paham alur perancangan.',
      blocks: [
        {
          id: `${projectKey}-s2-h`,
          type: 'heading',
          level: 2,
          content: 'Rumusan Masalah & Tujuan',
          column: 'left',
          animation: { type: 'slide-left', delay: 0.05, duration: 0.38 },
        },
        {
          id: `${projectKey}-s2-list`,
          type: 'list',
          column: 'left',
          items: [
            'Mengatasi permasalahan nyata di lingkungan sekolah dan asrama secara terukur.',
            'Menerapkan tahapan Engineering Design Process: Ask, Imagine, Plan, Create, Test, Improve.',
            'Menghasilkan prototipe aman, hemat energi, dan mudah dirawat santri.',
          ],
          animation: { type: 'slide-up', delay: 0.14, duration: 0.4, stagger: 0.08 },
        },
        {
          id: `${projectKey}-s2-quote`,
          type: 'quote',
          column: 'left',
          content: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi sesamanya.',
          author: 'Semangat Riset Santri PPJM',
          animation: { type: 'fade', delay: 0.3, duration: 0.35 },
        },
        {
          id: `${projectKey}-s2-h2`,
          type: 'heading',
          level: 2,
          content: specEntries.length > 0 ? 'Spesifikasi Teknis Utama' : 'Parameter Desain',
          column: 'right',
          animation: { type: 'slide-right', delay: 0.1, duration: 0.38 },
        },
        ...(specEntries.length > 0
          ? specEntries.map(([k, v], idx) => ({
              id: `${projectKey}-s2-stat-${idx}`,
              type: 'stat' as const,
              column: 'right' as const,
              label: k.replace(/_/g, ' ').toUpperCase(),
              value: String(v),
              animation: { type: 'zoom' as const, delay: 0.18 + idx * 0.07, duration: 0.32 },
            }))
          : [
              {
                id: `${projectKey}-s2-stat-1`,
                type: 'stat' as const,
                column: 'right' as const,
                label: 'JUMLAH UJI COBA',
                value: '3 Percobaan Terukur',
                animation: { type: 'zoom' as const, delay: 0.18, duration: 0.32 },
              },
              {
                id: `${projectKey}-s2-stat-2`,
                type: 'stat' as const,
                column: 'right' as const,
                label: 'STANDAR K3',
                value: '100% Aman & Ramah Lingkungan',
                animation: { type: 'zoom' as const, delay: 0.26, duration: 0.32 },
              },
            ]),
      ],
    },

    // Slide 3: Fullscreen Image Backdrop or Split Technical Showcase
    ...(isCodeProject
      ? [
          {
            id: `${projectKey}-s3`,
            tag: 'Slide 03 • Arsitektur & Logika Sistem',
            layout: 'split' as const,
            background: {
              type: 'solid' as const,
              color: '#0B1220',
            },
            style: {
              textColor: '#F8FAFC',
              mutedColor: '#94A3B8',
              accentColor: '#38BDF8',
              fontFamily: '"Plus Jakarta Sans", sans-serif',
            },
            transition: 'fade-scale' as const,
            duration: 9,
            speakerNotes:
              'Jelaskan alur pembacaan sensor / logika kode secara ringkas tanpa membaca baris per baris. Fokus pada input -> proses -> output.',
            blocks: [
              {
                id: `${projectKey}-s3-h`,
                type: 'heading',
                level: 2 as const,
                content: 'Logika Otomasi & Pemrosesan Data',
                column: 'left' as const,
                animation: { type: 'slide-up' as const, delay: 0.05, duration: 0.35 },
              },
              {
                id: `${projectKey}-s3-t`,
                type: 'text',
                content:
                  'Sistem membaca input sensor secara berkala, membandingkannya dengan ambang batas kalibrasi, lalu menjalankan aktuator atau menampilkan hasil secara otomatis.',
                column: 'left' as const,
                animation: { type: 'fade' as const, delay: 0.14, duration: 0.35 },
              },
              {
                id: `${projectKey}-s3-list`,
                type: 'list',
                column: 'left' as const,
                ordered: true,
                items: [
                  'Inisialisasi perangkat dan kalibrasi sensor awal.',
                  'Pembacaan data real-time setiap interval 2 detik.',
                  'Eksekusi aksi otomatis + pencatatan log evaluasi.',
                ],
                animation: { type: 'slide-up' as const, delay: 0.2, duration: 0.38, stagger: 0.07 },
              },
              {
                id: `${projectKey}-s3-code`,
                type: 'code',
                column: 'right' as const,
                language: 'typescript',
                content: `// Siklus Kontrol Otomasi Santri STEM\nfunction evaluateSystem(sensorValue: number, threshold = 45) {\n  if (sensorValue < threshold) {\n    return { action: 'ACTIVATE', status: 'OPTIMAL' };\n  }\n  return { action: 'STANDBY', status: 'TERJAGA' };\n}`,
                animation: { type: 'zoom' as const, delay: 0.2, duration: 0.42 },
              },
            ],
          },
        ]
      : [
          {
            id: `${projectKey}-s3`,
            tag: 'Slide 03 • Dokumentasi Perakitan & Uji Coba',
            layout: 'grid' as const,
            background: {
              type: 'gradient' as const,
              gradient: 'linear-gradient(160deg, #F1F7F4 0%, #E4EFEA 100%)',
            },
            style: {
              textColor: '#0F172A',
              mutedColor: '#475569',
              accentColor: '#115E59',
              cardBackground: '#FFFFFF',
              cardBorder: '1px solid #D5E5DE',
              borderRadius: '14px',
            },
            transition: 'slide' as const,
            duration: 8,
            speakerNotes:
              'Tunjukkan dokumentasi proses perakitan dan jelaskan satu perbaikan penting yang dilakukan setelah percobaan pertama.',
            blocks: [
              {
                id: `${projectKey}-s3-h`,
                type: 'heading',
                level: 2 as const,
                content: 'Dokumentasi Perakitan & Pengujian',
                column: 'full' as const,
                animation: { type: 'slide-up' as const, delay: 0.05, duration: 0.35 },
              },
              {
                id: `${projectKey}-s3-gal`,
                type: 'gallery',
                column: 'full' as const,
                images: [
                  {
                    url: thumbnail,
                    alt: `${title} — Tampilan Utama`,
                    caption: 'Prototipe Hasil Akhir',
                  },
                  {
                    url: '/images/stem/hydrolift_dokumentasi_pelaksanaan1.jpg',
                    alt: 'Tahap Perakitan Tim Santri',
                    caption: 'Proses Perakitan & Kalibrasi',
                  },
                  {
                    url: '/images/stem/hydrolift_dokumentasi_pelaksanaan2.jpg',
                    alt: 'Pengujian dan Pengukuran Data',
                    caption: 'Uji Coba & Pencatatan Data',
                  },
                ],
                animation: { type: 'zoom' as const, delay: 0.14, duration: 0.4, stagger: 0.08 },
              },
            ],
          },
        ]),

    // Slide 4: Fullscreen Background Image with High-Contrast Overlay (Hasil & Dampak)
    {
      id: `${projectKey}-s4`,
      tag: 'Slide 04 • Hasil Evaluasi & Dampak',
      layout: 'fullscreen-image',
      background: {
        type: 'image',
        imageUrl: thumbnail,
        size: 'cover',
        overlay: 'linear-gradient(135deg, rgba(13, 34, 58, 0.88) 0%, rgba(17, 94, 89, 0.82) 100%)',
      },
      style: {
        textColor: '#FFFFFF',
        mutedColor: 'rgba(226, 232, 240, 0.9)',
        accentColor: '#F0C24B',
        alignment: 'left',
      },
      transition: 'fade-scale',
      duration: 7,
      speakerNotes:
        'Sorot hasil nyata dari uji coba yang telah dilakukan kelompok dan sebutkan manfaatnya bagi sekolah atau pesantren.',
      blocks: [
        {
          id: `${projectKey}-s4-h`,
          type: 'heading',
          level: 1,
          content: 'Hasil Pengujian & Peningkatan Kinerja',
          column: 'full',
          animation: { type: 'slide-up', delay: 0.06, duration: 0.38 },
        },
        {
          id: `${projectKey}-s4-list`,
          type: 'list',
          column: 'full',
          items: [
            'Prototipe lolos uji fungsi 3 kali berturut-turut dengan stabilitas meningkat setelah revisi desain.',
            'Penggunaan komponen efisien membuat biaya pembuatan terjangkau untuk skala laboratorium sekolah.',
            'Siap dipamerkan pada kegiatan Showroom Karya Santri & Expo STEM SMP Plus JM.',
          ],
          animation: { type: 'slide-up', delay: 0.18, duration: 0.4, stagger: 0.08 },
        },
      ],
    },

    // Slide 5: Centered Closing Slide
    {
      id: `${projectKey}-s5`,
      tag: 'Slide 05 • Penutup & Tanya Jawab',
      layout: 'centered',
      background: {
        type: 'gradient',
        gradient: 'radial-gradient(circle at top right, #1E3A5F 0%, #0F2338 55%, #071320 100%)',
      },
      style: {
        textColor: '#FFFFFF',
        mutedColor: 'rgba(203, 213, 225, 0.88)',
        accentColor: '#F0C24B',
        alignment: 'center',
      },
      transition: 'fade',
      duration: 6,
      speakerNotes:
        'Tutup dengan ucapan terima kasih kepada Ustadz/Ustadzah dan teman-teman, lalu persilakan audiens mengajukan pertanyaan.',
      blocks: [
        {
          id: `${projectKey}-s5-h`,
          type: 'heading',
          level: 1,
          content: 'Terima Kasih & Sesi Tanya Jawab',
          column: 'full',
          animation: { type: 'zoom', delay: 0.06, duration: 0.4 },
        },
        {
          id: `${projectKey}-s5-q`,
          type: 'quote',
          content: 'Wassalamu’alaikum warahmatullahi wabarakatuh',
          author: `${teamLabel} — SMP Plus Jauharul Maknuun`,
          column: 'full',
          animation: { type: 'fade', delay: 0.2, duration: 0.4 },
        },
      ],
    },
  ];

  return slides;
}

/**
 * Single concise 1-slide pitch (for testing single-slide presentation UX)
 */
function buildSinglePitchSlide(
  projectKey: string,
  title: string,
  summary: string,
  thumbnail: string,
  teamLabel: string
): PresentationSlide[] {
  return [
    {
      id: `${projectKey}-single`,
      tag: 'One-Page Pitch • Ringkasan Proyek',
      layout: 'image-left',
      background: {
        type: 'gradient',
        gradient: 'linear-gradient(125deg, #0E2A47 0%, #1E3A5F 50%, #115E59 100%)',
      },
      style: {
        textColor: '#FFFFFF',
        mutedColor: 'rgba(226, 232, 240, 0.88)',
        accentColor: '#F0C24B',
      },
      transition: 'fade-scale',
      duration: 10,
      speakerNotes:
        'Presentasi kilat 1 slide (elevator pitch): sampaikan judul, masalah yang diselesaikan, cara kerja alat, dan hasil utamanya dalam 90 detik.',
      blocks: [
        {
          id: `${projectKey}-single-img`,
          type: 'image',
          url: thumbnail,
          alt: title,
          objectFit: 'contain',
          caption: 'Prototipe Komposter Otomatis',
          column: 'left',
          style: { borderRadius: '16px' },
          animation: { type: 'zoom', delay: 0.08, duration: 0.4 },
        },
        {
          id: `${projectKey}-single-h`,
          type: 'heading',
          level: 1,
          content: title,
          column: 'right',
          animation: { type: 'slide-up', delay: 0.1, duration: 0.38 },
        },
        {
          id: `${projectKey}-single-t`,
          type: 'text',
          content: summary,
          column: 'right',
          animation: { type: 'fade', delay: 0.2, duration: 0.36 },
        },
        {
          id: `${projectKey}-single-list`,
          type: 'list',
          column: 'right',
          items: [
            'Sensor kelembaban otomatis menjaga suhu kompos optimal.',
            'Mengolah sampah organik dapur asrama menjadi pupuk tanaman.',
            `Tim: ${teamLabel}`,
          ],
          animation: { type: 'slide-up', delay: 0.28, duration: 0.38, stagger: 0.07 },
        },
      ],
    },
  ];
}

/**
 * Complete 12-slide STEM presentation deck for Hydrolift (proj-001) showcasing
 * all layouts, background images, gradients, typography, blocks, animations, and notes.
 */
function buildTwelveSlideHydroliftDeck(
  projectKey: string,
  title: string,
  summary: string,
  teamLabel: string,
  mentor: string
): PresentationSlide[] {
  const base5 = buildRichProjectSlides(
    projectKey,
    title,
    'Robotika & Fisika STEM',
    summary,
    '/images/stem/hydrolift_foto_display_topik.jpg',
    teamLabel,
    mentor,
    {
      prinsip: 'Hukum Pascal (P1 = P2)',
      aktuator: 'Spuit Hidrolik 10ml & 20ml',
      rangka: 'Stik Kayu & Penyangga Gunting',
      beban_uji: 'Hingga 350 Gram Stabil',
    }
  );

  const extraSlides: PresentationSlide[] = [
    {
      id: `${projectKey}-s5`,
      tag: 'Slide 05 • Analisis Masalah & Tujuan',
      layout: 'two-column',
      background: { type: 'gradient', gradient: 'linear-gradient(135deg, #102A43 0%, #1E3A5F 100%)' },
      style: { textColor: '#FFFFFF', mutedColor: 'rgba(226,232,240,0.88)', accentColor: '#F0C24B' },
      transition: 'fade-scale',
      duration: 7,
      speakerNotes: 'Jelaskan mengapa kita membutuhkan alat pengangkat beban yang stabil tanpa motor listrik untuk pembelajaran fisika praktis.',
      blocks: [
        {
          id: `${projectKey}-s5-h`,
          type: 'heading',
          level: 2,
          content: 'Mengapa Mekanisme Hidrolik?',
          column: 'left',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        {
          id: `${projectKey}-s5-list`,
          type: 'list',
          column: 'left',
          items: [
            'Memperagakan penguatan gaya secara langsung dan aman di kelas.',
            'Tidak membutuhkan arus listrik atau baterai bertegangan tinggi.',
            'Melatih presisi pengukuran gaya, jarak angkat, dan keseimbangan beban.',
          ],
          animation: { type: 'slide-up', delay: 0.14, duration: 0.38, stagger: 0.07 },
        },
        {
          id: `${projectKey}-s5-stat1`,
          type: 'stat',
          column: 'right',
          label: 'TARGET KETINGGIAN ANGKAT',
          value: '12 cm Vertikal Stabil',
          animation: { type: 'zoom', delay: 0.18, duration: 0.32 },
        },
        {
          id: `${projectKey}-s5-stat2`,
          type: 'stat',
          column: 'right',
          label: 'EFISIENSI GAYA',
          value: '2× Penguatan Tekanan',
          animation: { type: 'zoom', delay: 0.26, duration: 0.32 },
        },
      ],
    },
    {
      id: `${projectKey}-s6`,
      tag: 'Slide 06 • Konsep Hukum Pascal',
      layout: 'two-column',
      background: { type: 'solid', color: '#F8FAFC' },
      style: { textColor: '#0F172A', mutedColor: '#475569', accentColor: '#1E3A5F' },
      transition: 'slide',
      duration: 7,
      speakerNotes: 'Tekankan bahwa tekanan yang diberikan pada zat cair dalam ruang tertutup diteruskan sama besar ke segala arah.',
      blocks: [
        {
          id: `${projectKey}-s6-h`,
          type: 'heading',
          level: 2,
          content: 'Rumus & Prinsip Tekanan Zat Cair',
          column: 'left',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        {
          id: `${projectKey}-s6-t`,
          type: 'text',
          content: 'Ketika piston kecil ditekan dengan gaya F1 pada luas penampang A1, tekanan diteruskan melalui selang berisi air menuju piston besar A2 untuk menghasilkan gaya angkat F2 lebih besar.',
          column: 'left',
          animation: { type: 'fade', delay: 0.14, duration: 0.35 },
        },
        {
          id: `${projectKey}-s6-code`,
          type: 'code',
          language: 'rumus-fisika',
          column: 'right',
          content: 'P1 = P2\nF1 / A1 = F2 / A2\n\nKeuntungan Mekanis (KM) = A2 / A1\nContoh: A1 = 1.5 cm², A2 = 3.0 cm² -> KM = 2x',
          animation: { type: 'zoom', delay: 0.2, duration: 0.4 },
        },
      ],
    },
    {
      id: `${projectKey}-s7`,
      tag: 'Slide 07 • Alat & Bahan Perakitan',
      layout: 'grid',
      background: { type: 'gradient', gradient: 'linear-gradient(145deg, #0D223A 0%, #1E3A5F 100%)' },
      style: { textColor: '#FFFFFF', mutedColor: 'rgba(226,232,240,0.88)', accentColor: '#F0C24B' },
      transition: 'fade-scale',
      duration: 6,
      speakerNotes: 'Sebutkan bahwa seluruh bahan mudah ditemukan, ekonomis, dan aman digunakan di laboratorium SMP.',
      blocks: [
        {
          id: `${projectKey}-s7-h`,
          type: 'heading',
          level: 2,
          content: 'Komponen Utama Hydrolift',
          column: 'full',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        { id: `${projectKey}-s7-st1`, type: 'stat', label: 'SISTEM HIDROLIK', value: '2 Spuit + Selang Akuarium', animation: { type: 'zoom', delay: 0.12, duration: 0.3 } },
        { id: `${projectKey}-s7-st2`, type: 'stat', label: 'RANGKA SCISSOR', value: '24 Stik Kayu & Tusuk Sate', animation: { type: 'zoom', delay: 0.2, duration: 0.3 } },
        { id: `${projectKey}-s7-st3`, type: 'stat', label: 'FLUIDA KERJA', value: 'Air Berwarna (Bebas Gelembung)', animation: { type: 'zoom', delay: 0.28, duration: 0.3 } },
      ],
    },
    {
      id: `${projectKey}-s8`,
      tag: 'Slide 08 • Sketsa & Rancangan Awal',
      layout: 'image-left',
      background: { type: 'solid', color: '#FAF8F5' },
      style: { textColor: '#0F172A', mutedColor: '#475569', accentColor: '#115E59' },
      transition: 'slide',
      duration: 7,
      speakerNotes: 'Tunjukkan alasan pemilihan struktur mekanisme gunting (scissor lift) agar platform tetap datar saat naik.',
      blocks: [
        {
          id: `${projectKey}-s8-img`,
          type: 'image',
          url: '/images/stem/hydrolift_dokumentasi_pelaksanaan.jpg',
          alt: 'Dokumentasi Pelaksanaan Perakitan Hydrolift',
          objectFit: 'contain',
          caption: 'Sesi Perakitan Mekanisme Gunting',
          column: 'left',
          animation: { type: 'zoom', delay: 0.1, duration: 0.4 },
        },
        {
          id: `${projectKey}-s8-h`,
          type: 'heading',
          level: 2,
          content: 'Desain Mekanisme Gunting (Scissor Lift)',
          column: 'right',
          animation: { type: 'slide-right', delay: 0.08, duration: 0.36 },
        },
        {
          id: `${projectKey}-s8-list`,
          type: 'list',
          column: 'right',
          items: [
            'Poros tengah disusun sejajar agar gerak vertikal tidak miring.',
            'Alas bawah diberi rel geser supaya engsel bergerak halus.',
            'Sambungan selang dikunci rapat untuk mencegah kebocoran air.',
          ],
          animation: { type: 'slide-up', delay: 0.18, duration: 0.38, stagger: 0.07 },
        },
      ],
    },
    {
      id: `${projectKey}-s9`,
      tag: 'Slide 09 • Data Hasil 3 Percobaan',
      layout: 'two-column',
      background: { type: 'gradient', gradient: 'linear-gradient(135deg, #0B1220 0%, #16263F 100%)' },
      style: { textColor: '#F8FAFC', mutedColor: '#CBD5E1', accentColor: '#38BDF8' },
      transition: 'fade-scale',
      duration: 8,
      speakerNotes: 'Bacakan perbandingan tinggi angkat dan kestabilan beban dari percobaan 1 hingga percobaan 3.',
      blocks: [
        {
          id: `${projectKey}-s9-h`,
          type: 'heading',
          level: 2,
          content: 'Rekapitulasi Uji Beban (3 Percobaan)',
          column: 'left',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        {
          id: `${projectKey}-s9-list`,
          type: 'list',
          ordered: true,
          column: 'left',
          items: [
            'Uji 1 (Beban 100g): Terangkat 8,5 cm — stabil, tanpa bocor.',
            'Uji 2 (Beban 200g): Terangkat 8,2 cm — alas sedikit bergetar.',
            'Uji 3 (Beban 350g, pasca revisi): Terangkat 9,0 cm — sangat stabil.',
          ],
          animation: { type: 'slide-up', delay: 0.16, duration: 0.4, stagger: 0.08 },
        },
        { id: `${projectKey}-s9-st1`, type: 'stat', column: 'right', label: 'BEBAN MAKSIMUM', value: '350 Gram', animation: { type: 'zoom', delay: 0.18, duration: 0.32 } },
        { id: `${projectKey}-s9-st2`, type: 'stat', column: 'right', label: 'TINGGI ANGKAT', value: '9,0 cm Vertikal', animation: { type: 'zoom', delay: 0.26, duration: 0.32 } },
        { id: `${projectKey}-s9-st3`, type: 'stat', column: 'right', label: 'KEBOCORAN FLUIDA', value: '0% (Kedap Air)', animation: { type: 'zoom', delay: 0.34, duration: 0.32 } },
      ],
    },
    {
      id: `${projectKey}-s10`,
      tag: 'Slide 10 • Evaluasi & Perbaikan Desain',
      layout: 'image-right',
      background: { type: 'image', imageUrl: '/images/stem/hydrolift_dokumentasi_pelaksanaan3.jpg', size: 'cover', overlay: 'linear-gradient(135deg, rgba(11,18,32,0.86) 0%, rgba(30,58,95,0.82) 100%)' },
      style: { textColor: '#FFFFFF', mutedColor: 'rgba(226,232,240,0.9)', accentColor: '#F0C24B' },
      transition: 'fade',
      duration: 7,
      speakerNotes: 'Jelaskan masalah gelembung udara pada uji awal dan bagaimana kelompok mengatasinya.',
      blocks: [
        {
          id: `${projectKey}-s10-h`,
          type: 'heading',
          level: 2,
          content: 'Iterasi Perbaikan (Improve)',
          column: 'left',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        {
          id: `${projectKey}-s10-list`,
          type: 'list',
          column: 'left',
          items: [
            'Mengeluarkan seluruh gelembung udara di selang agar tekanan tidak terkompresi.',
            'Menambah rangka penguat dobel pada engsel bawah untuk menahan beban 350 gram.',
            'Melapisi permukaan platform dengan karton antiselip.',
          ],
          animation: { type: 'slide-up', delay: 0.16, duration: 0.4, stagger: 0.08 },
        },
        {
          id: `${projectKey}-s10-img`,
          type: 'image',
          url: '/images/stem/hydrolift_dokumentasi_pelaksanaan3.jpg',
          alt: 'Uji Coba Final Hydrolift',
          objectFit: 'contain',
          caption: 'Hasil Uji Final Setelah Revisi',
          column: 'right',
          animation: { type: 'zoom', delay: 0.18, duration: 0.4 },
        },
      ],
    },
    {
      id: `${projectKey}-s11`,
      tag: 'Slide 11 • Penerapan di Dunia Nyata',
      layout: 'single',
      background: { type: 'solid', color: '#EEF5F2' },
      style: { textColor: '#0F172A', mutedColor: '#475569', accentColor: '#115E59' },
      transition: 'slide',
      duration: 6,
      speakerNotes: 'Hubungkan prototipe sederhana ini dengan teknologi hidrolik nyata yang sering dilihat santri sehari-hari.',
      blocks: [
        {
          id: `${projectKey}-s11-h`,
          type: 'heading',
          level: 2,
          content: 'Aplikasi Hukum Pascal di Industri & Kehidupan',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
        },
        {
          id: `${projectKey}-s11-list`,
          type: 'list',
          items: [
            'Dongkrak hidrolik dan lift bengkel pengangkat mobil.',
            'Sistem pengereman cakram hidrolik pada kendaraan bermotor.',
            'Lengan ekskavator konstruksi dan kursi perawatan dokter gigi.',
          ],
          animation: { type: 'slide-up', delay: 0.16, duration: 0.38, stagger: 0.08 },
        },
        {
          id: `${projectKey}-s11-q`,
          type: 'quote',
          content: 'Dari spuit sederhana di laboratorium pesantren, kita memahami prinsip yang menggerakkan mesin berat dunia.',
          author: teamLabel,
          animation: { type: 'fade', delay: 0.3, duration: 0.36 },
        },
      ],
    },
  ];

  // Combine slides 1..4, then 6..11, then closing slide (re-tagged as Slide 12)
  const closingSlide: PresentationSlide = {
    ...base5[4],
    id: `${projectKey}-s12`,
    tag: 'Slide 12 • Penutup & Tanya Jawab',
  };

  return [...base5.slice(0, 4), ...extraSlides, closingSlide];
}

export interface UseSantriProjectsOptions {
  profileName?: string;
  profileKelas?: string | null;
  tugasList?: TugasItem[];
  submissionsMap?: Record<string, TugasSubmission>;
}

export function useSantriProjects(options?: UseSantriProjectsOptions) {
  const [dbProjects, setDbProjects] = useState<any[]>([]);
  const [standaloneTugas, setStandaloneTugas] = useState<TugasItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localVersion, setLocalVersion] = useState(0);

  const hasContextTugas = Array.isArray(options?.tugasList);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!isSupabaseConfigured()) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const queries: Promise<any>[] = [
          (supabase as any)
            .from('stem_projects')
            .select('*')
            .order('created_at', { ascending: false }),
        ];
        if (!hasContextTugas) {
          queries.push(
            (supabase as any)
              .from('tugas')
              .select('*')
              .eq('tipe', 'project')
              .order('deadline', { ascending: true })
          );
        }

        const results = await Promise.all(queries);
        if (!active) return;

        const projRes = results[0];
        if (!projRes.error && Array.isArray(projRes.data)) {
          setDbProjects(projRes.data.filter((row: any) => row.is_active !== false));
        }

        if (!hasContextTugas && results[1] && !results[1].error && Array.isArray(results[1].data)) {
          setStandaloneTugas(results[1].data as TugasItem[]);
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'Gagal memuat data proyek.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [hasContextTugas]);

  const effectiveTugas = options?.tugasList ?? standaloneTugas;
  const effectiveSubmissions = options?.submissionsMap ?? {};
  const profileName = options?.profileName || 'Santri SMP Plus JM';
  const profileKelas = options?.profileKelas || 'Kelas 8 A';

  const saveProjectSlides = useCallback((projectId: string, slides: PresentationSlide[]) => {
    writeLocalCustomSlides(projectId, slides);
    setLocalVersion((v) => v + 1);
  }, []);

  const projects: SantriProjectItem[] = useMemo(() => {
    void localVersion;
    const list: SantriProjectItem[] = [];
    const seenTitles = new Set<string>();

    // 1. Live Supabase stem_projects
    dbProjects.forEach((row: any, idx: number) => {
      const id = `db-${row.id}`;
      const title = String(row.title || 'Proyek Santri').trim();
      seenTitles.add(title.toLowerCase());
      const thumb = row.cover_image || '/images/stem/hydrolift_foto_display_topik.jpg';
      const category = row.category || 'STEM & Riset';
      const teamLabel = row.author_santri || `Tim ${profileKelas}`;
      const summary =
        row.description ||
        'Proyek terapan santri SMP Plus Jauharul Maknuun yang mengintegrasikan sains, teknologi, dan karya nyata.';
      const status: SantriProjectItem['status'] = row.is_portfolio
        ? 'Selesai'
        : idx % 2 === 0
        ? 'Siap Presentasi'
        : 'Aktif';

      const dbCustomSlides =
        row.specs && Array.isArray(row.specs.slides)
          ? (row.specs.slides as PresentationSlide[])
          : null;
      const localSlides = readLocalCustomSlides(id);
      const slides =
        localSlides ??
        dbCustomSlides ??
        buildRichProjectSlides(
          id,
          title,
          category,
          summary,
          thumb,
          teamLabel,
          'Tim Guru STEM & Riset JM',
          row.specs
        );

      list.push({
        id,
        title,
        category,
        level: row.kelas || profileKelas,
        status,
        progress: status === 'Selesai' ? 100 : status === 'Siap Presentasi' ? 88 : 65,
        summary,
        thumbnail: thumb,
        mentor: 'Tim Guru STEM & Riset JM',
        teamLabel,
        presentationSchedule: status === 'Selesai' ? 'Sudah Dipresentasikan' : 'Pekan Depan • Lab STEM',
        presentationDuration: '5 Menit + 2 Menit Tanya Jawab',
        presentationUrl: row.assignment_doc_url || row.syllabus_url || undefined,
        source: 'database',
        edpStep: status === 'Selesai' ? 6 : status === 'Siap Presentasi' ? 5 : 4,
        slides,
        materiLinks: row.syllabus_url
          ? [{ title: 'Silabus & Panduan Proyek', type: 'Dokumen', url: row.syllabus_url }]
          : [],
        lkpdLinks: row.assignment_doc_url
          ? [{ title: 'Lembar Tugas / Dokumen Proyek', url: row.assignment_doc_url }]
          : [],
        rubrik: DEFAULT_PRESENTATION_RUBRIK,
      });
    });

    // 2. Project-type Tugas
    effectiveTugas
      .filter((t) => t.tipe === 'project')
      .forEach((t) => {
        if (seenTitles.has(t.judul.toLowerCase())) return;
        seenTitles.add(t.judul.toLowerCase());
        const id = `tugas-${t.id}`;
        const sub = effectiveSubmissions[t.id];
        const status: SantriProjectItem['status'] =
          sub?.status === 'dinilai'
            ? 'Selesai'
            : sub?.status === 'dikumpulkan'
            ? 'Siap Presentasi'
            : 'Aktif';
        const thumb = '/images/stem/hydrolift_dokumentasi_pelaksanaan.jpg';
        const mentor = t.guru_nama || 'Ustadz/Ustadzah Pengampu';
        const deadlineText = new Date(t.deadline).toLocaleDateString('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
        const summary = `Tugas Proyek ${t.mapel} untuk kelas ${t.kelas_target}. Selesaikan laporan, prototipe, dan siapkan presentasi di depan kelas.`;
        const localSlides = readLocalCustomSlides(id);
        const slides =
          localSlides ??
          buildRichProjectSlides(id, t.judul, t.mapel, summary, thumb, profileName, mentor);

        list.push({
          id,
          title: t.judul,
          category: t.mapel || 'Tugas Proyek',
          level: t.kelas_target || 'SMP',
          status,
          progress: status === 'Selesai' ? 100 : status === 'Siap Presentasi' ? 90 : 55,
          summary,
          thumbnail: thumb,
          mentor,
          teamLabel: profileName,
          presentationSchedule: `Target: ${deadlineText}`,
          presentationDuration: '5 Menit Presentasi Kelas',
          source: 'tugas',
          linkedTugasId: t.id,
          edpStep: status === 'Selesai' ? 6 : status === 'Siap Presentasi' ? 5 : 3,
          slides,
          materiLinks: [],
          lkpdLinks: (t.attachment_url || []).map((u, i) => ({
            title: `Lampiran Panduan Proyek #${i + 1}`,
            url: u,
          })),
          rubrik: DEFAULT_PRESENTATION_RUBRIK,
        });
      });

    // 3. Structured Curated STEM_PROJECTS
    STEM_PROJECTS.forEach((sp, idx) => {
      if (seenTitles.has(sp.title.toLowerCase())) return;
      seenTitles.add(sp.title.toLowerCase());
      const status: SantriProjectItem['status'] =
        sp.status === 'Selesai'
          ? 'Selesai'
          : idx === 0
          ? 'Siap Presentasi'
          : 'Aktif';
      const mentor =
        idx === 0
          ? 'Ustadzah Ria & Ustadzah Anggun'
          : idx === 1
          ? 'Ustadz Riski, S.T., M.Pd.'
          : 'Tim Pembina STEM SMP Plus JM';
      const schedule =
        idx === 0
          ? 'Kamis, 09:30 WIB • Lab STEM'
          : idx === 1
          ? 'Sabtu, 08:30 WIB • Lapangan Utama'
          : 'Pekan Evaluasi Proyek • Ruang Kelas';
      const thumb =
        idx === 2
          ? '/images/stem/hydrolift_dokumentasi_pelaksanaan2.jpg'
          : idx === 3
          ? '/images/stem/hydrolift_dokumentasi_pelaksanaan1.jpg'
          : sp.thumbnail;

      const localSlides = readLocalCustomSlides(sp.id);
      let defaultSlides: PresentationSlide[];
      if (sp.id === 'proj-001') {
        defaultSlides = buildTwelveSlideHydroliftDeck(
          sp.id,
          sp.title,
          sp.summary,
          `Kelompok ${profileKelas}`,
          mentor
        );
      } else if (sp.id === 'proj-005') {
        // 0-slide draft project so empty state + "Buat Slide Pertama" flow is always exercisable
        defaultSlides = [];
      } else if (sp.id === 'proj-006') {
        // 1-slide concise elevator pitch project
        defaultSlides = buildSinglePitchSlide(
          sp.id,
          sp.title,
          sp.summary,
          thumb,
          `Kelompok ${profileKelas}`
        );
      } else {
        defaultSlides = buildRichProjectSlides(
          sp.id,
          sp.title,
          sp.category,
          sp.summary,
          thumb,
          `Kelompok ${profileKelas}`,
          mentor
        );
      }

      const slides = localSlides ?? defaultSlides;

      list.push({
        id: sp.id,
        title: sp.title,
        category: sp.category,
        level: sp.level,
        status,
        progress: status === 'Selesai' ? 100 : status === 'Siap Presentasi' ? 85 : idx === 1 ? 65 : 40,
        summary: sp.summary,
        thumbnail: thumb,
        mentor,
        teamLabel: `Kelompok ${profileKelas}`,
        presentationSchedule: schedule,
        presentationDuration: idx === 1 ? '3 Menit + Demo Peluncuran' : '5 Menit + 2 Menit Tanya Jawab',
        source: 'kurikulum',
        edpStep: status === 'Selesai' ? 6 : status === 'Siap Presentasi' ? 5 : idx === 1 ? 4 : 2,
        slides,
        materiLinks: sp.materi.map((m) => ({ title: m.title, type: m.type.toUpperCase(), url: m.url })),
        lkpdLinks: sp.lkpd.map((l) => ({ title: l.title, url: l.pdfUrl })),
        rubrik: sp.rubrik.length > 0 ? sp.rubrik : DEFAULT_PRESENTATION_RUBRIK,
      });
    });

    return list;
  }, [dbProjects, effectiveTugas, effectiveSubmissions, profileName, profileKelas, localVersion]);

  return {
    projects,
    loading,
    error,
    saveProjectSlides,
  };
}
