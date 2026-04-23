import { Component, computed, inject, signal } from '@angular/core';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { WochenTrackerStore } from '../store/wochen-tracker.store';

interface ChartBar {
  stimmung: number;
  koerper: number;
  essen: number;
  hygiene: number;
  kw: number;
}

interface Insight {
  type: 'warning' | 'positive' | 'info';
  title: string;
  description: string;
  icon: string;
}

// ── Statistik-Hilfsfunktionen (pure, kein State) ────────────────────

/** Arithmetisches Mittel */
const mean = (values: number[]): number =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

/** Median – robust gegen Ausreißer */
const median = (values: number[]): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Standardabweichung (Population) */
const stdDev = (values: number[]): number => {
  if (values.length < 2) return 0;
  const avg = mean(values);
  return Math.sqrt(
    values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length,
  );
};

/** Prüft ob ein Array nennenswerte Varianz hat */
const hasVariance = (values: number[]): boolean => stdDev(values) > 0.01;

/**
 * Pearson-Korrelationskoeffizient r ∈ [-1, 1].
 * Gibt null zurück wenn zu wenig Daten oder keine Varianz
 * (statt stillschweigend 0 → unterscheidet "kein Zusammenhang" von "nicht messbar").
 */
const pearson = (xs: number[], ys: number[]): number | null => {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  if (!hasVariance(xs) || !hasVariance(ys)) return null;

  const mx = mean(xs),
    my = mean(ys);
  let num = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i] - mx;
    const y = ys[i] - my;
    num += x * y;
    dx += x * x;
    dy += y * y;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? null : num / denom;
};

/**
 * Lineare Regression – gibt Steigung (slope) pro Woche zurück.
 */
const trend = (values: number[]): number => {
  const n = values.length;
  if (n < 3) return 0;
  const indices = values.map((_, i) => i);
  const mx = mean(indices),
    my = mean(values);
  let num = 0,
    denom = 0;
  for (let i = 0; i < n; i++) {
    num += (i - mx) * (values[i] - my);
    denom += (i - mx) ** 2;
  }
  return denom === 0 ? 0 : num / denom;
};

/**
 * R² (Bestimmtheitsmaß) – wie gut erklärt der lineare Trend die Daten?
 * Nahe 1 = echte Tendenz, nahe 0 = Ausreißer oder Rauschen.
 */
const rSquared = (values: number[]): number => {
  const n = values.length;
  if (n < 3) return 0;
  const slope = trend(values);
  const avgY = mean(values);
  const avgX = mean(values.map((_, i) => i));
  const intercept = avgY - slope * avgX;
  const ssTot = values.reduce((s, v) => s + (v - avgY) ** 2, 0);
  if (ssTot === 0) return 0;
  const ssRes = values.reduce(
    (s, v, i) => s + (v - (intercept + slope * i)) ** 2,
    0,
  );
  return 1 - ssRes / ssTot;
};

/**
 * Zählt Ausreißer: Werte die > threshold vom Median abweichen.
 */
const countOutliers = (
  values: number[],
  threshold = 2,
): { count: number; indices: number[] } => {
  const med = median(values);
  const indices: number[] = [];
  values.forEach((v, i) => {
    if (Math.abs(v - med) > threshold) indices.push(i);
  });
  return { count: indices.length, indices };
};

/** Sichere Medikamenten-Adhärenz (0–1) mit Fallback */
const getMedAdherence = (week: FormInterface): number =>
  Object.values(week.tabletten ?? {}).filter(Boolean).length / 7;

/** Anzahl aktiver Symptome mit Fallback */
const getSymptomCount = (week: FormInterface): number =>
  Object.values(week.symptome ?? {}).filter(Boolean).length;

const trendEmoji = (slope: number, thresholdPerWeek = 0.3): string => {
  if (slope > thresholdPerWeek) return '↑';
  if (slope < -thresholdPerWeek) return '↓';
  return '→';
};

@Component({
  selector: 'app-analysis',
  standalone: true,
  imports: [],
  templateUrl: './analysis.html',
  styleUrl: './analysis.css',
})
export class Analysis {
  selectedPeriod = signal<string>('4weeks');
  private store = inject(WochenTrackerStore);

  // ── Bestehende Signale (Signatur bleibt identisch) ──────────────

  historyData = computed<FormInterface[]>(() => this.store.History());

  ngOnInit(): void {
    const now = new Date();
    now.setDate(now.getDate() - 28);
    this.store.getHistorySince({ since: now });
  }

  rawData = computed<ChartBar[]>(() =>
    this.historyData().map((entry) => ({
      stimmung: entry.stimmung,
      koerper: entry.koerperlich,
      essen: entry.essenTrinken,
      hygiene: entry.hygiene,
      kw: parseInt(entry.kalenderWoche.replace(/\D/g, '')) || 0,
    })),
  );

  averages = computed(() => {
    const data = this.historyData();
    if (!data.length) {
      return { stimmung: '–', koerper: '–', medikamente: '–' };
    }

    const totalMedDays = data.reduce((acc, curr) => {
      return acc + Object.values(curr.tabletten ?? {}).filter(Boolean).length;
    }, 0);

    return {
      stimmung: mean(data.map((d) => d.stimmung)).toFixed(1),
      koerper: mean(data.map((d) => d.koerperlich)).toFixed(1),
      medikamente: `${((totalMedDays / (data.length * 7)) * 100).toFixed(0)}%`,
    };
  });

  svgPoints = computed(() => {
    const data = this.rawData();
    const empty = { stimmung: '', koerper: '', essen: '', hygiene: '' };
    if (data.length < 2) return empty;

    // Die Breite jeder Spalte in Prozent (flex-1 Äquivalent)
    const colWidth = 100 / data.length;

    const generatePath = (key: keyof ChartBar) =>
      data
        .map((d, i) => {
          // X ist immer exakt die Mitte der jeweiligen Spalte
          const x = (i + 0.5) * colWidth;
          const y = 100 - Number(d[key]) * 10;
          return `${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(' ');

    return {
      stimmung: generatePath('stimmung'),
      koerper: generatePath('koerper'),
      essen: generatePath('essen'),
      hygiene: generatePath('hygiene'),
    };
  });

  /** Trend-Daten für die Summary-Cards */
  cardTrends = computed(() => {
    const data = this.historyData();
    if (data.length < 2) {
      return {
        stimmung: { value: 0, label: 'stabil', direction: 'flat' as const },
        koerper: { value: 0, label: 'stabil', direction: 'flat' as const },
        medDelta: { value: 0, label: 'stabil', direction: 'flat' as const },
      };
    }

    const classify = (slope: number, threshold = 0.3) => ({
      value: slope,
      label:
        slope > threshold
          ? `+${slope.toFixed(1)}`
          : slope < -threshold
            ? slope.toFixed(1)
            : '±0.0',
      direction: (slope > threshold
        ? 'up'
        : slope < -threshold
          ? 'down'
          : 'flat') as 'up' | 'down' | 'flat',
    });

    const stSlope = trend(data.map((d) => d.stimmung));
    const koSlope = trend(data.map((d) => d.koerperlich));

    const currMed = getMedAdherence(data[data.length - 1]) * 100;
    const prevMed = getMedAdherence(data[data.length - 2]) * 100;
    const medDiff = currMed - prevMed;

    return {
      stimmung: classify(stSlope),
      koerper: classify(koSlope),
      medDelta: {
        value: medDiff,
        label:
          medDiff > 3
            ? `+${medDiff.toFixed(0)}%`
            : medDiff < -3
              ? `${medDiff.toFixed(0)}%`
              : '±0%',
        direction: (medDiff > 3 ? 'up' : medDiff < -3 ? 'down' : 'flat') as
          | 'up'
          | 'down'
          | 'flat',
      },
    };
  });

  // ── Insights-Engine v3 ──────────────────────────────────────────

  dynamicInsights = computed<Insight[]>(() => {
    const data = this.historyData();
    if (data.length < 2) return [];

    const insights: Insight[] = [];
    const currentWeek = data[data.length - 1];
    const previousWeek = data[data.length - 2];

    const stimmungArr = data.map((d) => d.stimmung);
    const koerperArr = data.map((d) => d.koerperlich);
    const essenArr = data.map((d) => d.essenTrinken);
    const hygieneArr = data.map((d) => d.hygiene);
    const medArr = data.map(getMedAdherence);
    const symptomArr = data.map(getSymptomCount);

    // ─── 1. Trend (mit R² gegen Ausreißer-Fehlalarme) ────────

    const stimmungSlope = trend(stimmungArr);
    const stimmungR2 = rSquared(stimmungArr);
    const stimmungOutliers = countOutliers(stimmungArr);

    if (Math.abs(stimmungSlope) > 0.3) {
      if (stimmungR2 >= 0.4) {
        // Echter Trend – R² bestätigt linearen Verlauf
        const falling = stimmungSlope < 0;
        insights.push({
          type: falling ? 'warning' : 'positive',
          title: `Stimmung: ${falling ? 'fallend' : 'steigend'}er Trend`,
          icon: falling ? 'trending_down' : 'trending_up',
          description: falling
            ? `Deine Stimmung zeigt einen konsistenten Abwärtstrend ` +
              `(<strong>${stimmungSlope.toFixed(2)}/Woche</strong>, R² = ${stimmungR2.toFixed(2)}). ` +
              `Das ist kein einzelner Ausrutscher, sondern eine Entwicklung.`
            : `Deine Stimmung verbessert sich stetig ` +
              `(<strong>+${stimmungSlope.toFixed(2)}/Woche</strong>, R² = ${stimmungR2.toFixed(2)}). ` +
              `Weiter so!`,
        });
      } else if (stimmungOutliers.count >= 1 && stimmungOutliers.count <= 2) {
        // Kein Trend, sondern Ausreißer
        const outlierInfo = stimmungOutliers.indices
          .map((i) => `KW ${this.rawData()[i]?.kw}: ${stimmungArr[i]}`)
          .join(', ');
        insights.push({
          type: 'info',
          title: 'Einzelne Ausreißer, kein Trend',
          icon: 'pin_drop',
          description:
            `Deine Stimmung ist überwiegend stabil, aber einzelne Wochen ` +
            `weichen stark ab (${outlierInfo}). ` +
            `Gibt es für diese Ausreißer einen konkreten Anlass?`,
        });
      }
    }

    const koerperSlope = trend(koerperArr);
    const koerperR2 = rSquared(koerperArr);

    if (koerperSlope < -0.3 && koerperR2 >= 0.4) {
      insights.push({
        type: 'warning',
        title: `Körperliches Befinden: Trend ${trendEmoji(koerperSlope)}`,
        icon: 'fitness_center',
        description:
          `Dein körperliches Befinden sinkt kontinuierlich ` +
          `(<strong>${koerperSlope.toFixed(2)}/Woche</strong>, R² = ${koerperR2.toFixed(2)}).`,
      });
    }

    // ─── 2. Schwankungen (Ausreißer-Zählung statt nur σ) ─────

    if (data.length >= 4) {
      const outliers = countOutliers(stimmungArr);

      if (outliers.count >= 3) {
        const sd = stdDev(stimmungArr);
        insights.push({
          type: 'info',
          title: 'Starke Stimmungsschwankungen',
          icon: 'show_chart',
          description:
            `In <strong>${outliers.count} von ${data.length} Wochen</strong> weicht ` +
            `deine Stimmung stark vom Median (${median(stimmungArr).toFixed(0)}) ab ` +
            `(σ = ${sd.toFixed(1)}). Ein stabiler Alltag kann helfen.`,
        });
      }
    }

    // ─── 3. Persistente Symptome ──────────────────────────────
    //
    // Erkennt Symptome in ≥ 80 % der Wochen. Fängt genau den Fall
    // ab, den alle Kontrastgruppen-Analysen verpassen.

    if (data.length >= 3) {
      const symptomKeys = Object.keys(
        data[0].symptome ?? {},
      ) as (keyof FormInterface['symptome'])[];

      const symptomLabels: Record<string, string> = {
        unruhe: 'Unruhe',
        appetit: 'Appetitlosigkeit',
        magen: 'Magenprobleme',
        schlaf: 'Schlafprobleme',
        gereizt: 'Gereiztheit',
        kopfschmerz: 'Kopfschmerzen',
        zittern: 'Zittern',
        anspannung: 'Anspannung',
      };

      const persistent = symptomKeys.filter((key) => {
        const rate = data.filter((w) => w.symptome?.[key]).length / data.length;
        return rate >= 0.8;
      });

      if (persistent.length > 0) {
        const names = persistent.map((k) => symptomLabels[k] ?? k).join(', ');
        insights.push({
          type: 'warning',
          title: 'Anhaltende Symptome',
          icon: 'report_problem',
          description:
            `Seit <strong>${data.length} Wochen</strong> meldest du durchgehend: ` +
            `<strong>${names}</strong>. Chronische Muster verdienen ` +
            `besondere Aufmerksamkeit – besprich das bei deinem nächsten Arzttermin.`,
        });
      }
    }

    // ─── 4. Medikamente ↔ Symptome (varianzehrlich) ──────────

    const rMedSymptoms = pearson(medArr, symptomArr);
    const lowMedWeeks = data.filter((w) => getMedAdherence(w) <= 0.7);
    const goodMedWeeks = data.filter((w) => getMedAdherence(w) > 0.7);

    if (rMedSymptoms === null && data.length >= 4) {
      // Keine Varianz → ehrlich "nicht auswertbar"
      const noSymptomVar = !hasVariance(symptomArr);
      const noMedVar = !hasVariance(medArr);
      let reason: string;
      if (noSymptomVar && noMedVar) {
        reason =
          'sowohl Symptomanzahl als auch Einnahmetreue sind jede Woche nahezu gleich';
      } else if (noSymptomVar) {
        reason = `deine Symptomanzahl ist konstant (${symptomArr[0]} pro Woche)`;
      } else {
        reason = 'deine Einnahmetreue schwankt kaum';
      }
      insights.push({
        type: 'info',
        title: 'Medikamente ↔ Symptome: Nicht auswertbar',
        icon: 'medication',
        description:
          `Eine Korrelation lässt sich aktuell nicht berechnen, weil ${reason}. ` +
          `Das bedeutet nicht, dass kein Zusammenhang besteht – ` +
          `die Datenlage gibt es nur noch nicht her.`,
      });
    } else if (
      rMedSymptoms !== null &&
      lowMedWeeks.length >= 1 &&
      goodMedWeeks.length >= 1
    ) {
      const avgSymptomsLow = mean(lowMedWeeks.map(getSymptomCount));
      const avgSymptomsGood = mean(goodMedWeeks.map(getSymptomCount));
      const diff = avgSymptomsLow - avgSymptomsGood;

      if (diff > 0.5) {
        insights.push({
          type: 'warning',
          title: 'Medikamente & Symptomlast',
          icon: 'medication',
          description:
            `Wochen mit ≤ 70 % Einnahmetreue: <strong>${avgSymptomsLow.toFixed(1)} Symptome</strong>, ` +
            `vs. <strong>${avgSymptomsGood.toFixed(1)}</strong> bei guter Einnahme ` +
            `(r = ${rMedSymptoms.toFixed(2)}).`,
        });
      } else if (diff <= 0) {
        insights.push({
          type: 'info',
          title: 'Medikamente: Kein klarer Symptom-Effekt',
          icon: 'medication',
          description:
            `Kein messbarer Zusammenhang zwischen Einnahmetreue und ` +
            `Symptomanzahl (r = ${rMedSymptoms.toFixed(2)}). ` +
            `Besprich das mit deinem Arzt.`,
        });
      }
    }

    // Medikamenten-Trend (mit R²)
    const medSlope = trend(medArr);
    const medR2 = rSquared(medArr);

    if (medSlope < -0.05 && medR2 >= 0.3 && data.length >= 4) {
      insights.push({
        type: 'warning',
        title: 'Einnahmetreue sinkt',
        icon: 'event_busy',
        description:
          `Deine Medikamenten-Adhärenz nimmt systematisch ab ` +
          `(<strong>${(medSlope * 100).toFixed(1)} pp/Woche</strong>, ` +
          `R² = ${medR2.toFixed(2)}). Gibt es Hindernisse?`,
      });
    }

    // ─── 5. Schlaf ↔ Körper & Stimmung ────────────────────────
    //
    // Kontrastgruppen-Vergleich, nur wenn beide Gruppen existieren.
    // Persistente Schlafprobleme werden in § 3 abgedeckt.

    const sleepBad = data.filter((w) => w.symptome?.schlaf);
    const sleepGood = data.filter((w) => !w.symptome?.schlaf);

    if (sleepBad.length >= 1 && sleepGood.length >= 1) {
      const kBad = mean(sleepBad.map((w) => w.koerperlich));
      const kGood = mean(sleepGood.map((w) => w.koerperlich));
      const sBad = mean(sleepBad.map((w) => w.stimmung));
      const sGood = mean(sleepGood.map((w) => w.stimmung));

      const parts: string[] = [];
      if (kGood - kBad > 1)
        parts.push(
          `Körper <strong>${kBad.toFixed(1)}</strong> vs. ${kGood.toFixed(1)}`,
        );
      if (sGood - sBad > 1)
        parts.push(
          `Stimmung <strong>${sBad.toFixed(1)}</strong> vs. ${sGood.toFixed(1)}`,
        );

      if (parts.length > 0) {
        insights.push({
          type: 'warning',
          title: 'Schlaf beeinflusst alles',
          icon: 'bedtime',
          description:
            `Wochen mit Schlafproblemen: ${parts.join('; ')}. ` +
            `Schlaf ist dein größter Hebel.`,
        });
      }
    }

    // ─── 6. Ernährung ↔ Stimmung ─────────────────────────────

    const rFood = pearson(essenArr, stimmungArr);

    if (rFood !== null && data.length >= 4) {
      if (rFood > 0.4) {
        insights.push({
          type: 'positive',
          title: 'Ernährung als Stimmungs-Booster',
          icon: 'restaurant',
          description:
            `Messbare Korrelation zwischen Ernährung und Stimmung ` +
            `(r = <strong>${rFood.toFixed(2)}</strong>). Gute Mahlzeiten zahlen sich aus.`,
        });
      } else if (rFood < -0.3) {
        insights.push({
          type: 'info',
          title: 'Stimmung & Ernährung entkoppelt',
          icon: 'restaurant',
          description:
            `Ernährung und Stimmung korrelieren bei dir nicht positiv ` +
            `(r = ${rFood.toFixed(2)}). Andere Faktoren dominieren.`,
        });
      }
    }

    // ─── 7. Hygiene-Frühwarnung ──────────────────────────────

    const rHygiene = pearson(hygieneArr, stimmungArr);

    if (
      currentWeek.hygiene < previousWeek.hygiene &&
      currentWeek.hygiene <= 5
    ) {
      const extra =
        rHygiene !== null && rHygiene > 0.4
          ? ` Historisch korreliert Hygiene bei dir mit Stimmung (r = ${rHygiene.toFixed(2)}).`
          : ` Beobachte, ob sich das auf deine Stimmung auswirkt.`;
      insights.push({
        type: 'warning',
        title: 'Hygiene-Frühwarnung',
        icon: 'waves',
        description:
          `Hygiene-Wert auf <strong>${currentWeek.hygiene}</strong> gefallen ` +
          `(Vorwoche: ${previousWeek.hygiene}).${extra}`,
      });
    }

    // ─── 8. Anspannung/Unruhe (nur mit Kontrastgruppen) ──────
    //
    // Persistente Unruhe ohne Kontrastgruppe → § 3 greift.

    const stressed = data.filter(
      (w) => w.symptome?.anspannung || w.symptome?.unruhe,
    );
    const calm = data.filter(
      (w) => !w.symptome?.anspannung && !w.symptome?.unruhe,
    );

    if (
      stressed.length >= 1 &&
      calm.length >= 1 &&
      (currentWeek.symptome?.anspannung || currentWeek.symptome?.unruhe)
    ) {
      const effects: string[] = [];

      const kStressed = mean(stressed.map((w) => w.koerperlich));
      const kCalm = mean(calm.map((w) => w.koerperlich));
      if (kCalm - kStressed > 0.8) {
        effects.push(
          `Körper sinkt auf <strong>${kStressed.toFixed(1)}</strong> (sonst ${kCalm.toFixed(1)})`,
        );
      }

      const sStressed = mean(stressed.map((w) => w.stimmung));
      const sCalm = mean(calm.map((w) => w.stimmung));
      if (sCalm - sStressed > 0.8) {
        effects.push(
          `Stimmung fällt auf <strong>${sStressed.toFixed(1)}</strong> (sonst ${sCalm.toFixed(1)})`,
        );
      }

      const checkSymptoms: (keyof FormInterface['symptome'])[] = [
        'kopfschmerz',
        'magen',
        'schlaf',
        'zittern',
      ];
      const labels: Record<string, string> = {
        kopfschmerz: 'Kopfschmerzen',
        magen: 'Magenprobleme',
        schlaf: 'Schlafprobleme',
        zittern: 'Zittern',
      };
      const overrep = checkSymptoms.filter((key) => {
        const rateS =
          stressed.filter((w) => w.symptome?.[key]).length / stressed.length;
        const rateC =
          calm.filter((w) => w.symptome?.[key]).length / calm.length;
        return rateS - rateC > 0.2;
      });

      if (overrep.length > 0) {
        effects.push(
          `Begleitsymptome häufiger: <strong>${overrep.map((k) => labels[k] ?? k).join(', ')}</strong>`,
        );
      }

      if (effects.length > 0) {
        insights.push({
          type: 'info',
          title: 'Anspannung & ihre Folgen',
          icon: 'psychology',
          description:
            `Du meldest Anspannung/Unruhe. Messbare Auswirkungen: ` +
            `${effects.join('; ')}.`,
        });
      }
    }

    // ─── 9. Positive Streak ──────────────────────────────────

    const streakIdx = [...data]
      .reverse()
      .findIndex((w) => w.stimmung < 6 || w.koerperlich < 6);
    const streak = streakIdx === -1 ? data.length : streakIdx;

    if (streak >= 3) {
      insights.push({
        type: 'positive',
        title: `${streak} gute Wochen in Folge`,
        icon: 'emoji_events',
        description:
          `<strong>${streak} Wochen</strong> hintereinander solide Werte (≥ 6). ` +
          `Echte Stabilität – halte fest, was funktioniert.`,
      });
    }

    // ─── 10. Woche-zu-Woche (kontextbewusst) ─────────────────
    //
    // Unterscheidet echte Verbesserung von Rückkehr nach Ausreißer.

    const moodDelta = currentWeek.stimmung - previousWeek.stimmung;

    if (Math.abs(moodDelta) >= 3) {
      const med = median(stimmungArr);
      const prevWasOutlier = Math.abs(previousWeek.stimmung - med) > 2;
      const currIsBaseline = Math.abs(currentWeek.stimmung - med) <= 1;
      const currAboveMedian = currentWeek.stimmung > med + 1;

      if (moodDelta > 0 && prevWasOutlier && currIsBaseline) {
        insights.push({
          type: 'info',
          title: 'Rückkehr zum Normalniveau',
          icon: 'keyboard_return',
          description:
            `Stimmung von ${previousWeek.stimmung} auf ${currentWeek.stimmung} gestiegen – ` +
            `das ist eine Erholung nach einem Einbruch, keine Verbesserung ` +
            `über dein übliches Niveau (Median: ${med.toFixed(0)}).`,
        });
      } else if (moodDelta > 0 && currAboveMedian) {
        insights.push({
          type: 'positive',
          title: 'Deutlicher Stimmungs-Sprung',
          icon: 'arrow_upward',
          description:
            `Stimmung um <strong>+${moodDelta}</strong> gestiegen ` +
            `(${previousWeek.stimmung} → ${currentWeek.stimmung}), ` +
            `über deinem Median (${med.toFixed(0)}). Was hat diese Woche anders gemacht?`,
        });
      } else if (moodDelta < 0) {
        insights.push({
          type: 'warning',
          title: 'Deutlicher Stimmungs-Einbruch',
          icon: 'arrow_downward',
          description:
            `Stimmung um <strong>${moodDelta}</strong> gefallen ` +
            `(${previousWeek.stimmung} → ${currentWeek.stimmung}). ` +
            `Gibt es einen konkreten Auslöser?`,
        });
      }
    }

    // ─── 11. Gesamtbild (Median statt Mean) ──────────────────

    if (data.length >= 4) {
      const areas = [
        { label: 'Stimmung', val: median(stimmungArr) },
        { label: 'Körper', val: median(koerperArr) },
        { label: 'Ernährung', val: median(essenArr) },
        { label: 'Hygiene', val: median(hygieneArr) },
      ];
      const sorted = [...areas].sort((a, b) => a.val - b.val);
      const weakest = sorted[0];
      const strongest = sorted[sorted.length - 1];

      if (strongest.val - weakest.val > 2) {
        insights.push({
          type: 'info',
          title: 'Dein Profil im Überblick',
          icon: 'insights',
          description:
            `Stärkster Bereich: <strong>${strongest.label}</strong> (Median ${strongest.val.toFixed(0)}), ` +
            `schwächster: <strong>${weakest.label}</strong> (Median ${weakest.val.toFixed(0)}). ` +
            `Gezieltes Investment im schwächsten Bereich hebt das Gesamtbild.`,
        });
      }
    }

    return insights;
  });

  // ── Period-Steuerung ────────────────────────────────────────────

  private readonly periodMap: Record<string, number> = {
    '4weeks': 28,
    '8weeks': 56,
  };

  onPeriodChange(event: Event): void {
    const period = (event.target as HTMLSelectElement).value;
    this.selectedPeriod.set(period);

    const since = new Date();
    const days = this.periodMap[period];
    if (days) {
      since.setDate(since.getDate() - days);
    } else {
      since.setTime(0);
    }

    this.store.getHistorySince({ since });
  }
}
