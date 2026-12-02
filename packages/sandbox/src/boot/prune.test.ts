import { describe, expect, it } from 'vitest';
import { planPrune } from './images.js';

const id = (c: string) => `sha256:${c.repeat(64)}`;

describe('planPrune', () => {
  it('lists every labelled image once, sorted, when no sandbox run exists', () => {
    const plan = planPrune('', '\n', `${id('b')}\n${id('a')}\n${id('b')}\n`);
    expect(plan).toEqual({ ok: true, ids: [id('a'), id('b')] });
  });

  it('refuses while a sandbox container exists (a case may be between build and boot)', () => {
    const plan = planPrune('abc123\n', '', id('a'));
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.refused).toMatch(/1 container\(s\), 0 network\(s\)/);
  });

  it('refuses while a case network exists, even with no container on it', () => {
    expect(planPrune('', 'net1\nnet2\n', id('a'))).toMatchObject({ ok: false });
  });

  it('refuses output that is not an image id instead of passing it to docker', () => {
    const plan = planPrune('', '', `${id('a')}\n--force\n`);
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.refused).toContain('--force');
  });

  it('has nothing to do when no labelled image exists', () => {
    expect(planPrune('', '', '')).toEqual({ ok: true, ids: [] });
  });
});
