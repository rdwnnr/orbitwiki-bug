import React, {useMemo, useState} from 'react';
import {AlertCircle, ArrowRight, CheckCircle2} from 'lucide-react';
import {EditableText} from './EditableTextContext';
import type {ThemeConfig} from '../types';

interface SumangeqGuideProps {
  theme: ThemeConfig;
  onGoTranslate: () => void;
}

interface SpellingRule {
  title: string;
  body: string;
  example: string;
}

const RULES: SpellingRule[] = [
  {
    title: '1. Tanda glotal pakai huruf q',
    body: "Tanda glotal ditulis dengan huruf q, bukan apostrof (') maupun huruf k.",
    example: "Benar: bémbéq, sumangeq, anaq · Salah: bémbé', bémbék",
  },
  {
    title: '2. Peringkasan nasal ganda (nng / nny)',
    body: 'Gabungan nasal ngng diringkas menjadi nng, dan nyny diringkas menjadi nny.',
    example: 'ngng → nng · nyny → nny',
  },
  {
    title: '3. Peringkasan iya / uwa menjadi ia / ua',
    body: 'Urutan iya diringkas menjadi ia, dan uwa diringkas menjadi ua.',
    example: 'iya → ia · uwa → ua',
  },
  {
    title: '4. Huruf mati di tengah kata',
    body: 'Tidak ada huruf mati di tengah kata selain nasal m (sebelum b, p), n (sebelum t, d, r), ng (sebelum k, g), serta glotal q.',
    example: 'm + b/p · n + t/d/r · ng + k/g · q',
  },
  {
    title: '5. Akhiran kata',
    body: 'Akhiran kata hanya boleh berupa ng, glotal q, atau vokal terbuka (a, i, u, e, é, o).',
    example: 'Akhiran valid: -ng, -q, -a, -i, -u, -e, -é, -o',
  },
  {
    title: '6. Vokal e (pepet) dan é (taling)',
    body: 'Gunakan e polos untuk bunyi pepet, dan é beraksen untuk bunyi taling.',
    example: 'Pepet: tellu · Taling: bémbéq',
  },
  {
    title: '7. Kata tanpa padanan Bugis',
    body: 'Jika sebuah istilah belum bisa diterjemahkan ke bahasa Bugis, boleh menggunakan bahasa Indonesia.',
    example: 'Misal istilah teknis antarmuka / sistem',
  },
];

interface HintItem {
  label: string;
  suggestion: string;
}

function checkBugisSpelling(input: string): HintItem[] {
  const hints: HintItem[] = [];
  const raw = input.trim();
  if (!raw) return hints;

  if (/['’`´]/.test(raw)) {
    hints.push({
      label: "Ditemukan tanda apostrof (')",
      suggestion: 'Ganti tanda glotal menjadi huruf q.',
    });
  }
  if (/ngng/i.test(raw)) {
    hints.push({
      label: 'Ditemukan "ngng"',
      suggestion: 'Ringkas menjadi "nng".',
    });
  }
  if (/nyny/i.test(raw)) {
    hints.push({
      label: 'Ditemukan "nyny"',
      suggestion: 'Ringkas menjadi "nny".',
    });
  }
  if (/iya/i.test(raw)) {
    hints.push({
      label: 'Ditemukan "iya"',
      suggestion: 'Ringkas menjadi "ia".',
    });
  }
  if (/uwa/i.test(raw)) {
    hints.push({
      label: 'Ditemukan "uwa"',
      suggestion: 'Ringkas menjadi "ua".',
    });
  }

  const words = raw.split(/[\s,.;:!?()"{}[\]/]+/).filter(Boolean);
  const badEndings = new Set<string>();
  for (const w of words) {
    const clean = w.toLowerCase();
    // Skip URL/wiki variables like $1 or short acronyms
    if (clean.length <= 1 || /[^a-zé]/.test(clean)) continue;
    const endsValid = /(?:[aiueéoq]|ng)$/.test(clean);
    if (!endsValid) {
      badEndings.add(w);
    }
  }
  if (badEndings.size > 0) {
    hints.push({
      label: `Akhiran perlu dicek: ${Array.from(badEndings).slice(0, 4).join(', ')}`,
      suggestion: 'Akhiran Bugis hanya -ng, -q, atau vokal terbuka (a, i, u, e, é, o). Abaikan jika kata serapan Indonesia.',
    });
  }

  return hints;
}

export const SumangeqGuide: React.FC<SumangeqGuideProps> = ({theme, onGoTranslate}) => {
  const [sampleText, setSampleText] = useState('');
  const hints = useMemo(() => checkBugisSpelling(sampleText), [sampleText]);

  return (
    <div className="space-y-4 text-sm leading-relaxed">
      {/* Compact quick spelling checker */}
      <div
        className="space-y-2 rounded p-3"
        style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold" style={{color: theme.accent}}>
            <EditableText id="sumangeq_checker_title" fallback="Cek Cepat Ejaan Latin Bugis" />
          </span>
        </div>
        <textarea
          rows={2}
          value={sampleText}
          onChange={(e) => setSampleText(e.target.value)}
          placeholder="Ketik atau tempel kata Bugis (contoh: bémbé', ngng, iya)..."
          className="w-full rounded p-2 text-xs outline-none"
          style={{
            backgroundColor: theme.panel,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        />
        {sampleText.trim() && (
          <div className="space-y-1.5 pt-0.5">
            {hints.length === 0 ? (
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{color: '#34d399'}}>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Bagus! Tidak ada pelanggaran aturan utama terdeteksi.</span>
              </div>
            ) : (
              hints.map((h) => (
                <div
                  key={h.label}
                  className="flex items-start gap-1.5 rounded px-2 py-1.5 text-[11px]"
                  style={{backgroundColor: theme.panel, border: `1px solid ${theme.anomalyAlt}`}}
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{color: theme.anomalyAlt}} />
                  <div>
                    <div className="font-semibold" style={{color: theme.text}}>{h.label}</div>
                    <div style={{color: theme.muted}}>{h.suggestion}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 7 Rules Checklist */}
      <div className="space-y-2.5">
        {RULES.map((rule, idx) => (
          <div
            key={rule.title}
            className="space-y-1 border-b pb-2.5 last:border-b-0"
            style={{borderColor: theme.border}}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{color: theme.accent}}>
                <EditableText id={`sumangeq_rule_${idx + 1}_title`} fallback={rule.title} />
              </span>
            </div>
            <EditableText
              id={`sumangeq_rule_${idx + 1}_body`}
              fallback={rule.body}
              as="p"
              multiline
              className="text-xs leading-relaxed"
              style={{color: theme.text}}
            />
            <EditableText
              id={`sumangeq_rule_${idx + 1}_example`}
              fallback={rule.example}
              as="div"
              className="font-mono text-[11px]"
              style={{color: theme.muted}}
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onGoTranslate}
        className="pixel-btn inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
        style={{backgroundColor: theme.accent, color: theme.accentInk}}
      >
        <EditableText id="sumangeq_cta" fallback="Lanjut ke Lab MediaWiki" />
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};
