import { useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { CONCEPT_QUESTIONS } from '../sim/chemistryData';

export function ConceptCheckView() {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const answeredCount = Object.keys(selectedAnswers).length;
  const score = CONCEPT_QUESTIONS.reduce(
    (acc, q) => (selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
    0,
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            HKDSE Concept Check: Structure &amp; Melting Point
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Test common exam misconceptions on CO₂, NaCl, Iron, and Diamond.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-sm font-mono font-semibold text-slate-800 tabular-nums">
            Score: {score} / {CONCEPT_QUESTIONS.length}
          </div>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => setSelectedAnswers({})}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {CONCEPT_QUESTIONS.map((q, qIdx) => {
          const chosen = selectedAnswers[q.id];
          const isAnswered = chosen !== undefined;
          const isCorrect = chosen === q.correctIndex;

          return (
            <section
              key={q.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {qIdx + 1}. {q.question}
              </h2>

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const isThisChosen = chosen === optIdx;
                  const isThisCorrect = optIdx === q.correctIndex;

                  let btnStyle = 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100';
                  if (isAnswered) {
                    if (isThisCorrect) {
                      btnStyle = 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium';
                    } else if (isThisChosen && !isThisCorrect) {
                      btnStyle = 'bg-rose-50 border-rose-300 text-rose-950';
                    } else {
                      btnStyle = 'bg-white border-slate-200 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`w-full text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                        isAnswered ? 'cursor-default' : 'cursor-pointer'
                      } ${btnStyle}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isThisCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {isAnswered && isThisChosen && !isThisCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`mt-2 p-3 rounded-lg border text-xs leading-relaxed ${
                    isCorrect
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50/70 border-amber-200 text-amber-950'
                  }`}
                >
                  <span className="font-semibold">
                    {isCorrect ? 'Correct. ' : 'Explanation: '}
                  </span>
                  {q.explanation}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
