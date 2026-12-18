import { describe, it, expect } from 'vitest';
import plans from '../content/plans.json';
import sources from '../content/sources.json';
import symptoms from '../content/symptoms.json';
import tips from '../content/tips.json';
import type { CalendarEvent, CheckIn, Plan } from '../src/db/types';
import { buildLoadContext, evaluate, recommendToday } from '../src/engine/rules';
import { assessReadiness } from '../src/engine/readiness';
import { dailyTip, seasonOf } from '../src/engine/tips';

const P = plans as Plan[];
const plan = (id: string) => P.find((p) => p.id === id)!;
const src = new Set(sources.map((s) => s.id));
const ci = (p: Partial<CheckIn> = {}): CheckIn => ({ date: '2026-12-15', illness: 'none', complaints: [], savedAt: '', sleepHours: 8, sleepQuality: 4, fatigue: 2, soreness: 1, wellbeing: 4, load: 2, ...p });
const free: CalendarEvent[] = [{ source: 'manual', type: 'match', title: 'Spiel', start: new Date('2026-12-20T14:00').toISOString(), end: new Date('2026-12-20T15:45').toISOString() }];
const now = new Date('2026-12-15T10:00');
const ctxWith = (c?: CheckIn, prev: CheckIn[] = []) => buildLoadContext(free, [], now, undefined, assessReadiness(c, prev));

describe('Check-in und Regenerationsstatus', () => {
  it('guter Check-in: grün, Steuerung unverändert', () => {
    const r = assessReadiness(ci())!;
    expect(r.level).toBe('green');
    expect(recommendToday(ctxWith(ci()), []).planId).toBe('lower_explosive');
  });
  it('Fieber: kein Training, auch keine lockere Einheit', () => {
    const ctx = ctxWith(ci({ illness: 'fever' }));
    expect(ctx.readiness!.level).toBe('sick');
    expect(evaluate(plan('mobility_flow'), undefined, ctx).verdict).toBe('avoid');
    expect(recommendToday(ctx, []).planId).toBeUndefined();
  });
  it('Erkältung oberhalb des Halses: nur leicht', () => {
    const ctx = ctxWith(ci({ illness: 'above' }));
    expect(ctx.readiness!.level).toBe('red');
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).toBe('avoid');
    expect(evaluate(plan('mobility_flow'), undefined, ctx).verdict).toBe('ok');
  });
  it('wenig Schlaf: gelb, keine hochintensive Einheit ohne Hinweis', () => {
    const ctx = ctxWith(ci({ sleepHours: 5.5 }));
    expect(ctx.readiness!.level).toBe('yellow');
    expect(ctx.readiness!.factors.some((f) => f.sources.includes('walsh2021sleep'))).toBe(true);
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).not.toBe('ok');
  });
  it('starker Muskelkater: statt Beinen Oberkörper', () => {
    const ctx = ctxWith(ci({ soreness: 5 }));
    expect(recommendToday(ctx, []).planId).toBe('upper_physis');
  });
  it('Knie-Beschwerden mit Schmerz 7/10: rot, nur Regeneration', () => {
    const ctx = ctxWith(ci({ complaints: ['knee'], pain: 7 }));
    expect(ctx.readiness!.level).toBe('red');
    expect(recommendToday(ctx, []).planId).toBe('mobility_flow');
  });
  it('nach Krankheit schrittweise: keine hohe Intensität', () => {
    const r = assessReadiness(ci(), [ci({ date: '2026-12-14', illness: 'fever' })])!;
    expect(r.returnAfterIllness).toBe(true);
    expect(r.maxIntensity).toBe('mittel');
  });
  it('krank am Spieltag: nicht spielen', () => {
    const ctx = buildLoadContext(free, [], new Date('2026-12-20T09:00'), undefined, assessReadiness(ci({ illness: 'fever' })));
    expect(recommendToday(ctx, []).title).toContain('nicht spielen');
  });
});

describe('Gesundheitsinhalte', () => {
  it('alle Quellen existieren', () => {
    for (const s of symptoms.items) s.sources.forEach((x) => expect(src.has(x), `${s.id}: ${x}`).toBe(true));
    for (const s of symptoms.items) if ('medication' in s && s.medication) s.medication.sources.forEach((x) => expect(src.has(x), `${s.id}: ${x}`).toBe(true));
    for (const t of tips.tips) t.sources.forEach((x) => expect(src.has(x), `${t.id}: ${x}`).toBe(true));
    for (const s of symptoms.items) if ('plan' in s && s.plan) expect(P.some((p) => p.id === s.plan)).toBe(true);
  });
  it('Medikamente ohne Dosierungsangaben', () => {
    const text = JSON.stringify(symptoms);
    expect(text).not.toMatch(/\d+\s?mg/);
  });
  it('Tagestipp passt zur Jahreszeit', () => {
    expect(seasonOf(new Date('2026-12-17'))).toBe('winter');
    expect(['winter', 'all']).toContain(dailyTip(new Date('2026-12-17')).season);
    expect(['summer', 'all']).toContain(dailyTip(new Date('2026-07-10')).season);
  });
});

import supplements from '../content/supplements.json';
import md from '../content/matchday.json';
import equipment from '../content/equipment.json';

describe('Anpassungen ELEVENX', () => {
  it('frühere Beschwerden lösen nur bei neuer Meldung einen Hinweis aus', () => {
    expect(assessReadiness(ci(), [], ['hamstring'])!.factors.some((f) => f.text.includes('früher'))).toBe(false);
    const r = assessReadiness(ci({ complaints: ['hamstring'], pain: 3 }), [], ['hamstring'])!;
    expect(r.factors.some((f) => f.sources.includes('green2020hamstring'))).toBe(true);
  });
  it('Quellen und Schuh-Verweise gültig, keine Notrufnummern', () => {
    supplements.items.forEach((x) => x.sources.forEach((s) => expect(src.has(s), s).toBe(true)));
    const eq = new Set(equipment.map((e) => e.id));
    md.surfaces.forEach((s) => s.prefer.forEach((b) => expect(eq.has(b), b).toBe(true)));
    expect(JSON.stringify([symptoms, tips, md])).not.toMatch(/\b(112|116117)\b/);
  });
});

describe('Kopfstoß und Schlafschuld', () => {
  it('Kopfstoß sperrt Training, danach stufenweise', () => {
    expect(assessReadiness(ci({ complaints: ['head'] }))!.noTraining).toBe(true);
    const r = assessReadiness(ci(), [ci({ date: '2026-12-12', complaints: ['head'] })])!;
    expect(r.noTraining).toBe(false);
    expect(r.maxIntensity).toBe('niedrig');
    expect(r.factors.some((f) => f.text.includes('Kopfstoß vor 3 Tagen'))).toBe(true);
  });
  it('3 Nächte im Schnitt unter 7 h deckelt die Intensität, auch wenn die letzte Nacht reichte', () => {
    const r = assessReadiness(ci({ sleepHours: 7.2 }), [ci({ date: '2026-12-14', sleepHours: 6 }), ci({ date: '2026-12-13', sleepHours: 6.2 })])!;
    expect(r.maxIntensity).toBe('mittel');
    expect(r.factors.some((f) => f.text.includes('letzten 3 Nächte'))).toBe(true);
    expect(assessReadiness(ci({ sleepHours: 8 }), [ci({ date: '2026-12-14', sleepHours: 7.5 }), ci({ date: '2026-12-13', sleepHours: 7 })])!.factors.some((f) => f.text.includes('letzten 3 Nächte'))).toBe(false);
  });
});
