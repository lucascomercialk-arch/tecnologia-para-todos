import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createBrowserContext } from './vm-env.js';

function loadProgressContext() {
  return createBrowserContext(['js/progress.js'], {
    crypto: webcrypto,
  });
}

describe('js/progress.js — localStorage tpt_progress', () => {
  it('gera anon_id no formato ^usr_[a-f0-9]{8,16}$ e persiste em tpt_progress', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;

    const anonId = progress.getAnonId();
    expect(anonId).toMatch(/^usr_[a-f0-9]{8,16}$/);
    expect(progress.getAnonId()).toBe(anonId);

    const stored = JSON.parse(localStorage.getItem('tpt_progress'));
    expect(stored).toEqual({
      anon_id: anonId,
      completed: { python: [] },
    });
  });

  it('alterna e persiste aulas concluídas com deduplicação e notificação onChange', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;

    const events = [];
    const unsub = progress.onChange((evt) => events.push(evt));

    const first = progress.toggleLessonCompleted('aula-1', 'python');
    expect(first).toEqual({ changed: true, completed: true });
    expect(progress.isLessonCompleted('aula-1', 'python')).toBe(true);

    // Chamada repetida com mesmo valor não duplica nem dispara evento
    const duplicate = progress.setLessonCompleted('aula-1', true, 'python');
    expect(duplicate).toEqual({ changed: false, completed: true });
    expect(progress.getCompletedLessons('python')).toEqual(['aula-1']);

    progress.setLessonCompleted('aula-2', true, 'python');
    expect(progress.getCompletedLessons('python')).toEqual(['aula-1', 'aula-2']);

    const toggledOff = progress.toggleLessonCompleted('aula-1', 'python');
    expect(toggledOff).toEqual({ changed: true, completed: false });
    expect(progress.getCompletedLessons('python')).toEqual(['aula-2']);

    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({ track: 'python', lessonId: 'aula-1', completed: true });
    expect(events[2]).toMatchObject({ track: 'python', lessonId: 'aula-1', completed: false });

    unsub();
    progress.setLessonCompleted('aula-3', true, 'python');
    expect(events).toHaveLength(3);

    const saved = JSON.parse(localStorage.getItem('tpt_progress'));
    expect(saved.completed.python).toEqual(['aula-2', 'aula-3']);
  });

  it('calcula porcentagem corretamente e só libera 100% para aulas válidas', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;
    const validIds = ['aula-1', 'aula-2', 'aula-3'];

    // Injeta aulas falsas no localStorage para simular tentativa de adulteração
    localStorage.setItem(
      'tpt_progress',
      JSON.stringify({
        anon_id: 'usr_1234abcd',
        completed: {
          python: ['aula-1', 'aula-falsa-99', 'aula-falsa-100', 'aula-1'],
        },
      })
    );

    const partial = progress.getTrackStats(validIds, 'python');
    expect(partial.total).toBe(3);
    expect(partial.completedCount).toBe(1);
    expect(partial.completedIds).toEqual(['aula-1']);
    expect(partial.percent).toBe(33);
    expect(partial.isComplete).toBe(false);

    progress.setLessonCompleted('aula-2', true, 'python');
    const twoOfThree = progress.getTrackStats(validIds, 'python');
    expect(twoOfThree.percent).toBe(67);
    expect(twoOfThree.isComplete).toBe(false);

    progress.setLessonCompleted('aula-3', true, 'python');
    const done = progress.getTrackStats(validIds, 'python');
    expect(done.completedCount).toBe(3);
    expect(done.percent).toBe(100);
    expect(done.isComplete).toBe(true);
  });

  it('auto-repara JSON corrompido ou anon_id inválido sem lançar exceções', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;

    localStorage.setItem('tpt_progress', '{corrupted-json');
    expect(progress.getCompletedLessons('python')).toEqual([]);
    expect(progress.getAnonId()).toMatch(/^usr_[a-f0-9]{8,16}$/);

    localStorage.setItem(
      'tpt_progress',
      JSON.stringify({
        anon_id: 'invalid-id-<script>',
        completed: { python: ['aula-1', '<xss>', 123, 'aula-1'] },
      })
    );
    const fixedAnon = progress.getAnonId();
    expect(fixedAnon).toMatch(/^usr_[a-f0-9]{8,16}$/);
    expect(progress.getCompletedLessons('python')).toEqual(['aula-1']);
  });

  it('persiste e deduplica mini-desafios concluídos em tpt_challenges com evento onChange e stats', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;

    const events = [];
    progress.onChange((evt) => events.push(evt));

    expect(progress.getCompletedChallenges('python')).toEqual([]);
    expect(progress.isChallengeCompleted('a1-desafio-1', 'python')).toBe(false);

    const first = progress.setChallengeCompleted('a1-desafio-1', true, 'python');
    expect(first).toEqual({ changed: true, completed: true });
    expect(progress.isChallengeCompleted('a1-desafio-1', 'python')).toBe(true);

    // Chamada repetida não duplica nem emite evento extra
    const dup = progress.setChallengeCompleted('a1-desafio-1', true, 'python');
    expect(dup).toEqual({ changed: false, completed: true });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'challenge',
      track: 'python',
      challengeId: 'a1-desafio-1',
      completed: true,
      completedChallenges: ['a1-desafio-1'],
    });

    const stats = progress.getChallengeStats(['a1-desafio-1', 'a2-desafio-2', 'a3-desafio-1'], 'python');
    expect(stats).toEqual({
      track: 'python',
      total: 3,
      completedCount: 1,
      completedIds: ['a1-desafio-1'],
      percent: 33,
      isComplete: false,
    });

    const saved = JSON.parse(localStorage.getItem('tpt_challenges'));
    expect(saved.python).toEqual(['a1-desafio-1']);
  });

  it('auto-repara tpt_challenges corrompido ou com IDs inválidos e calcula próxima aula', () => {
    const { windowObj, localStorage } = loadProgressContext();
    const progress = windowObj.TPT.progress;

    localStorage.setItem('tpt_challenges', '{corrupted');
    expect(progress.getCompletedChallenges('python')).toEqual([]);
    expect(JSON.parse(localStorage.getItem('tpt_challenges'))).toEqual({ python: [] });

    localStorage.setItem(
      'tpt_challenges',
      JSON.stringify({
        python: ['a1-desafio-1', '<script>alert(1)</script>', 'a1-desafio-1', 42],
        '<bad-track>': ['x'],
      })
    );
    expect(progress.getCompletedChallenges('python')).toEqual(['a1-desafio-1']);
    expect(JSON.parse(localStorage.getItem('tpt_challenges'))).toEqual({
      python: ['a1-desafio-1'],
    });

    const order = ['aula-1', 'aula-2', 'aula-3'];
    expect(progress.getNextIncompleteLesson(order, 'python')).toBe('aula-1');
    progress.setLessonCompleted('aula-1', true, 'python');
    expect(progress.getNextIncompleteLesson(order, 'python')).toBe('aula-2');
    progress.setLessonCompleted('aula-2', true, 'python');
    progress.setLessonCompleted('aula-3', true, 'python');
    expect(progress.getNextIncompleteLesson(order, 'python')).toBeNull();
  });
});
