import React, { useState } from 'react';

interface PanicDecoyProps {
  panicKeyLabel: string;
  onRestore: () => void;
}

const TOPICS = [
  {
    id: 'eigen',
    title: 'Eigenvalues & Diagonalization',
    summary: 'For an n × n matrix A, a nonzero vector v is an eigenvector if Av = λv for scalar λ.',
    formulas: [
      'Characteristic Equation: det(A - λI) = 0',
      'Diagonalization: A = P D P⁻¹ (where columns of P are linearly independent eigenvectors)',
      'Trace Identity: tr(A) = Σ λᵢ and det(A) = Π λᵢ',
    ],
  },
  {
    id: 'ortho',
    title: 'Orthogonality & Projections',
    summary: 'Vectors u and v are orthogonal when uᵀv = 0. Orthogonal bases simplify least-squares projections.',
    formulas: [
      'Projection onto u: proj_u(y) = ((y · u) / (u · u)) u',
      'Gram-Schmidt Step: vₖ = xₖ - Σ ((xₖ · vⱼ) / (vⱼ · vⱼ)) vⱼ',
      'Least Squares Normal Equation: AᵀA x̂ = Aᵀb',
    ],
  },
  {
    id: 'svd',
    title: 'Singular Value Decomposition',
    summary: 'Any real m × n matrix A factors into U Σ Vᵀ where U and V are orthogonal and Σ is diagonal.',
    formulas: [
      'Factorization: A = U Σ Vᵀ',
      'Singular Values: σᵢ = √λᵢ(AᵀA) ≥ 0',
      'Frobenius Norm: ||A||_F = √(Σ σᵢ²)',
    ],
  },
];

function evaluateSafeArithmetic(expr: string): string {
  const cleaned = expr.replace(/[^0-9+\-*/().\s]/g, '');
  if (!cleaned.trim()) return '—';
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const out = fn();
    if (typeof out === 'number' && Number.isFinite(out)) {
      return Number.isInteger(out) ? String(out) : out.toFixed(4);
    }
    return 'Invalid';
  } catch {
    return 'Syntax error';
  }
}

export const PanicDecoy: React.FC<PanicDecoyProps> = ({ panicKeyLabel, onRestore }) => {
  const [activeTopic, setActiveTopic] = useState('eigen');
  const [expression, setExpression] = useState('(14 * 3) + 18 / 2');
  const [notes, setNotes] = useState(
    'Review Problem Set 7 before Friday quiz: verify symmetric matrices always have real eigenvalues and orthogonal eigenvectors.'
  );

  const topic = TOPICS.find((t) => t.id === activeTopic) ?? TOPICS[0];
  const calcResult = evaluateSafeArithmetic(expression);

  return (
    <div
      data-testid="panic-decoy"
      className="min-h-screen bg-[#FFFFFF] text-[#111827] font-sans antialiased"
    >
      <header className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-6 py-3 flex items-center justify-between">
        <div>
          <span className="text-sm font-semibold text-[#111827]">
            MATH 241 — Linear Algebra & Differential Systems
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#6B7280]">
          <span>Fall Semester Review</span>
          <button
            type="button"
            onClick={onRestore}
            className="px-2.5 py-1 rounded border border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]"
          >
            Return ({panicKeyLabel})
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTopic(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                activeTopic === t.id
                  ? 'bg-[#111827] text-white'
                  : 'text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        <section className="space-y-4">
          <h1 className="text-2xl font-semibold text-[#111827]">{topic.title}</h1>
          <p className="text-sm text-[#374151] leading-relaxed">{topic.summary}</p>
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-2">
            {topic.formulas.map((f, idx) => (
              <div key={idx} className="font-mono text-xs text-[#1F2937]">
                {idx + 1}. {f}
              </div>
            ))}
          </div>
        </section>

        <section className="grid md:grid-cols-2 gap-6 pt-2">
          <div className="rounded-lg border border-[#E5E7EB] p-4 space-y-2">
            <label htmlFor="decoy-calc" className="block text-xs font-semibold text-[#374151]">
              Quick Matrix / Scalar Scratchpad
            </label>
            <input
              id="decoy-calc"
              type="text"
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#D1D5DB] text-sm font-mono text-[#111827]"
            />
            <div className="text-xs text-[#6B7280] font-mono">
              Result: <strong className="text-[#111827]">{calcResult}</strong>
            </div>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] p-4 space-y-2">
            <label htmlFor="decoy-notes" className="block text-xs font-semibold text-[#374151]">
              Lecture Notes
            </label>
            <textarea
              id="decoy-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#D1D5DB] text-xs text-[#111827]"
            />
          </div>
        </section>
      </main>
    </div>
  );
};
