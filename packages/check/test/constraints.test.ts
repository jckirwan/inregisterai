import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Constraint } from '@inregister/definition';
import type { Problem } from '../src/index.ts';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import type { Definition } from '@inregister/definition';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Puts one more constraint in the signup owner, and says which input of `signup.start` it is on. */
function constrain(d: Mutable<Definition>, name: string, constraint: Constraint | Record<string, unknown>, input?: string): void {
  const owner = d.owners['signup']!;
  owner.constraints = { ...owner.constraints, [name]: constraint as Constraint };
  d.contract.constraints = { ...d.contract.constraints, [name]: constraint as Constraint };
  if (input === undefined) return;
  const action = owner.actions['signup.start']!;
  action.must = { ...action.must, [input]: [...(action.must?.[input] ?? []), name] };
  d.contract.actions['signup.start'] = action;
}

function word(d: Mutable<Definition>, key: string, value: string | { one: string; other: string }): void {
  for (const language of d.manifest.languages) (d.words[language] as Record<string, unknown>)[key] = value;
}

/** Takes a word out of every language, the product's base word too (0139), so a rule is left with none. */
function unword(d: Mutable<Definition>, key: string): void {
  for (const language of d.manifest.languages) delete (d.words[language] as Record<string, unknown>)[key];
}

const found = (problems: readonly Problem[], code: string): Problem => {
  const problem = problems.find(one => one.code === code);
  if (problem === undefined) throw new Error(`no ${code} in ${codes(problems).join(', ')}`);
  return problem;
};

describe('constraints (0125)', () => {
  test('a constraint with its word, on an input the call takes, is fine', () => {
    expect(codes(checkWith(d => {
      constrain(d, 'signup.short-company', { rule: 'max-length', length: 40 }, 'company');
      word(d, 'constraint.signup.short-company', 'Type a shorter name, at most {length} characters.');
    }))).toEqual([]);
  });

  test('IR677 must names a constraint that does not exist', () => {
    const problems = checkWith(d => {
      d.owners['signup']!.actions['signup.start']!.must = { name: ['signup.need-nmae'] };
    });
    expect(found(problems, 'IR677').where).toBe('state/signup.json: actions.signup.start.must.name');
  });

  test('IR678 must is on an input the action does not take or send', () => {
    const problems = checkWith(d => {
      constrain(d, 'signup.need-phone', { rule: 'required' }, 'phone');
      word(d, 'constraint.signup.need-phone', 'Add a phone number.');
    });
    expect(codes(problems)).toEqual(['IR678']);
  });

  test('IR678 must is not a map of inputs to lists of names', () => {
    for (const must of [['signup.need-name'], { name: 'signup.need-name' }, { name: [1] }]) {
      const problems = checkWith(d => {
        (d.owners['signup']!.actions['signup.start'] as { must?: unknown }).must = must;
      });
      expect(codes(problems)).toContain('IR678');
    }
  });

  test('IR679 a rule that is not on the list, a missing argument, one too many, and a wrong one', () => {
    for (const constraint of [{ rule: 'pattern', pattern: 'a+' }, { rule: 'constructor' }, { rule: 'min-length' }, { rule: 'required', length: 2 }, { rule: 'min-length', length: 0 }, { rule: 'min-length', length: '3' }, { rule: 'at-least', min: '2026-02-30' }]) {
      const problems = checkWith(d => {
        constrain(d, 'signup.odd', constraint);
      });
      expect([constraint, codes(problems)]).toEqual([constraint, ['IR679']]);
    }
  });

  test('IR680 the rule does not fit the type of the value', () => {
    const problems = checkWith(d => {
      constrain(d, 'signup.from-five', { rule: 'at-least', min: 5 }, 'name');
      word(d, 'constraint.signup.from-five', 'At least {min}.');
    });
    expect(codes(problems)).toEqual(['IR680']);
  });

  test('IR681 matches names something that is not another input of the action', () => {
    for (const field of ['password', 'email']) {
      const problems = checkWith(d => {
        constrain(d, 'signup.same', { rule: 'matches', field }, 'email');
        word(d, 'constraint.signup.same', 'These do not match.');
      });
      expect([field, codes(problems)]).toEqual([field, ['IR681']]);
    }
  });

  test('IR226 a constraint in use with no word, its own or its rule\'s', () => {
    const problems = checkWith(d => {
      constrain(d, 'signup.web', { rule: 'url' }, 'company');
      unword(d, 'constraint.url');
    });
    expect(found(problems, 'IR226').message).toContain('constraint.url');
  });

  test('a word for the rule serves a constraint with none of its own, in every language', () => {
    expect(codes(checkWith(d => {
      constrain(d, 'signup.web', { rule: 'url' }, 'company');
      word(d, 'constraint.url', 'Type a web address.');
    }))).toEqual([]);
    expect(codes(checkWith(d => {
      constrain(d, 'signup.web', { rule: 'url' }, 'company');
      unword(d, 'constraint.url');
      (d.words['en'] as Record<string, unknown>)['constraint.url'] = 'Type a web address.';
    }))).toEqual(['IR210', 'IR210']);
  });

  test('IR227 the word has a blank that is not one of the rule\'s arguments', () => {
    for (const blank of ['{size}', '{field}']) {
      const problems = checkWith(d => {
        constrain(d, 'signup.same', { rule: 'matches', field: 'email' }, 'company');
        word(d, 'constraint.signup.same', `Not the same as ${blank}.`);
      });
      expect([blank, codes(problems)]).toEqual([blank, ['IR227']]);
    }
  });

  test('IR214 a constraint word nothing uses is warned about', () => {
    const problems = checkWith(d => {
      word(d, 'constraint.signup.gone', 'Nobody reads this.');
    });
    expect(new Set(codes(problems))).toEqual(new Set(['IR214']));
  });

  test('IR683 warns when a field\'s own rule disagrees with the action\'s', () => {
    const problems = checkWith(d => {
      constrain(d, 'signup.short-company', { rule: 'max-length', length: 40 }, 'company');
      word(d, 'constraint.signup.short-company', 'At most {length}.');
      const text = JSON.stringify(entry(d, 'signup-form').composition).replace('"name":"company"', '"name":"company","maxlength":60');
      entry(d, 'signup-form').composition = JSON.parse(text);
    });
    expect(codes(problems)).toEqual(['IR683']);
    expect(problems[0]!.severity).toBe('warning');
    expect(problems[0]!.message).toContain('maxlength');
  });

  test('IR683 reads a field joined to the form from outside it', () => {
    const problems = checkWith(d => {
      constrain(d, 'signup.short-company', { rule: 'max-length', length: 40 }, 'company');
      word(d, 'constraint.signup.short-company', 'At most {length}.');
      const form = entry(d, 'signup-form').composition![0] as unknown as Record<string, unknown>;
      entry(d, 'signup-form').composition = [
        { ...form, props: { name: 'signup' } },
        { use: 'text-field', props: { name: 'company', maxlength: 60 }, text: { label: { $bind: 'text.companyLabel' } }, behaviours: [{ use: 'join-form', with: { form: 'signup' } }] },
      ] as never;
    });
    expect(codes(problems)).toContain('IR683');
  });

  test('a constraint name starts with its owner, and has one owner', () => {
    expect(codes(checkWith(d => {
      constrain(d, 'team.odd', { rule: 'required' });
    }))).toEqual(['IR626']);
    expect(codes(checkWith(d => {
      constrain(d, 'signup.odd', { rule: 'required' });
      d.owners['team']!.constraints = { 'signup.odd': { rule: 'required' } };
    }))).toEqual(expect.arrayContaining(['IR614']));
    expect(codes(checkWith(d => {
      constrain(d, 'signup.not a name', { rule: 'required' });
    }))).toEqual(['IR612']);
  });

  /** Puts a `must` on the `trial` slice, with the constraint it names and its word. */
  function onTrial(d: Mutable<Definition>, constraint: Record<string, unknown>, field: string): void {
    const owner = d.owners['trial']!;
    owner.constraints = { 'trial.odd': constraint as unknown as Constraint };
    d.contract.constraints = { ...d.contract.constraints, 'trial.odd': constraint as unknown as Constraint };
    const slice = owner.slices['trial']!;
    slice.must = { [field]: ['trial.odd'] };
    d.contract.state['trial'] = slice;
    word(d, 'constraint.trial.odd', 'Not this.');
  }

  test('a slice with a rule its starting value meets is fine', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'max-length', length: 200 }, 'message')))).toEqual([]);
  });

  test('an empty start is how a form begins, so a rule it does not meet yet is not refused', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'required' }, 'message')))).toEqual([]);
    expect(codes(checkWith(d => onTrial(d, { rule: 'min-length', length: 3 }, 'message')))).toEqual([]);
  });

  test('IR682 a slice starts with a value that does not fit its rules', () => {
    const problems = checkWith(d => {
      onTrial(d, { rule: 'min-length', length: 3 }, 'message');
      (d.contract.state['trial']!.initial as { message: string }).message = 'no';
    });
    expect(codes(problems)).toEqual(['IR682']);
    expect(problems[0]!.where).toBe('state/trial.json: slices.trial.initial.message');
  });

  test('IR678 a slice\'s must is on a field it does not have, and IR680 on one of the wrong type', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'required' }, 'nothing')))).toEqual(['IR678']);
    expect(codes(checkWith(d => onTrial(d, { rule: 'email' }, 'accepted')))).toEqual(['IR680']);
  });

  test('IR681 matches is not for a slice', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'matches', field: 'css' }, 'message')))).toEqual(['IR681']);
  });

  test('IR681 not-below reads a second input too, so it is not for a slice and names another input', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'not-below', field: 'css' }, 'message')))).toEqual(['IR681']);
    const problems = checkWith(d => {
      constrain(d, 'signup.after', { rule: 'not-below', field: 'nothing' }, 'email');
      word(d, 'constraint.signup.after', 'Pick a later one.');
    });
    expect(codes(problems)).toEqual(['IR681']);
  });

  const DAY = '2026-03-09';
  const trialDay = (d: Mutable<Definition>): void => {
    d.contract.actions['signup.start'] = d.owners['signup']!.actions['signup.start']!;
    d.owners['signup']!.actions['signup.start']!.takes = { type: 'object', properties: { arrive: { type: 'string' }, leave: { type: 'string' }, count: { type: 'number' } } };
  };
  const onDay = (constraint: Record<string, unknown>, input: string) => checkWith(d => {
    trialDay(d);
    constrain(d, 'signup.day', constraint, input);
    word(d, 'constraint.signup.day', 'Pick another day.');
  });
  /** A reading call that lists closed days. */
  const closed = (d: Mutable<Definition>, more: Record<string, unknown> = {}): void => {
    d.contract.calls['closed.list'] = { purpose: 'Days that are closed.', backend: { method: 'GET', path: '/closed' }, returns: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, reason: { type: 'string' } } } }, ...more } as never;
  };

  test('not-past and open-day go on a day, with a list or a reading call for the days', () => {
    expect(codes(onDay({ rule: 'not-past' }, 'arrive'))).toEqual([]);
    expect(codes(onDay({ rule: 'open-day', days: [{ date: DAY }, { date: DAY, to: '2026-03-12' }] }, 'arrive'))).toEqual([]);
    expect(codes(onDay({ rule: 'open-day', days: [{ date: DAY }], from: 'arrive' }, 'leave'))).toEqual([]);
    expect(codes(checkWith(d => {
      trialDay(d);
      closed(d);
      constrain(d, 'signup.day', { rule: 'open-day', days: { call: 'closed.list' } }, 'arrive');
      word(d, 'constraint.signup.day', 'Pick another day.');
    }))).not.toContain('IR684');
    expect(codes(onDay({ rule: 'not-past' }, 'count'))).toEqual(['IR680']);
  });

  test('IR679 closed days are days, and a reason typed in state is refused, since words are content', () => {
    for (const days of [[], [{ date: '2026-02-30' }], [{ date: DAY, to: '2026-03-01' }], [{ date: DAY, reason: 'Closed' }], 'closed', { call: '' }]) {
      expect([days, codes(onDay({ rule: 'open-day', days }, 'arrive'))]).toEqual([days, ['IR679']]);
    }
  });

  test('IR681 from names another input of the action', () => {
    expect(codes(onDay({ rule: 'open-day', days: [{ date: DAY }], from: 'gone' }, 'leave'))).toEqual(['IR681']);
  });

  test('IR684 the call for the days exists, reads, takes nothing that must be given and lists days', () => {
    const problems = (make: (d: Mutable<Definition>) => void) => checkWith(d => {
      trialDay(d);
      make(d);
      constrain(d, 'signup.day', { rule: 'open-day', days: { call: 'closed.list' } }, 'arrive');
      word(d, 'constraint.signup.day', 'Pick another day.');
    });
    for (const make of [
      () => undefined,
      (d: Mutable<Definition>) => closed(d, { backend: { method: 'POST', path: '/closed' } }),
      (d: Mutable<Definition>) => closed(d, { takes: { type: 'object', properties: { site: { type: 'string' } }, required: ['site'] } }),
      (d: Mutable<Definition>) => closed(d, { returns: { type: 'object' } }),
    ]) {
      expect(codes(problems(make))).toContain('IR684');
    }
  });

  test('a page binds the days and bounds of a constraint, for calendar and date-range', () => {
    const page = (path: string, constraint: Record<string, unknown>, said = true) => checkWith(d => {
      constrain(d, 'signup.day', constraint);
      if (!said) unword(d, 'constraint.open-day');
      if (said) word(d, 'constraint.signup.day', 'Closed.');
      d.entries['team-page']!.composition = [...(entry(d, 'team-page').composition ?? []), { use: 'date-field', props: { name: 'arrive', min: { $bind: path }, field: 'arrive' } }, { use: 'field-label', props: { for: 'arrive' }, text: { text: { $bind: 'content.title' } } }] as never;
    }).filter(problem => ['IR301', 'IR302', 'IR226', 'IR214'].includes(problem.code));
    expect(codes(page('constraint.signup.day.min', { rule: 'not-past' }, false))).toEqual([]);
    expect(codes(page('constraint.signup.day.min', { rule: 'open-day', days: [{ date: DAY }] }))).toContain('IR302');
    expect(codes(page('constraint.signup.gone.min', { rule: 'not-past' }, false))).toEqual(['IR302']);
    // Days a block shows each need their reason, so words are asked for even when no `must` names the constraint.
    expect(codes(page('constraint.signup.day.days', { rule: 'open-day', days: [{ date: DAY }] }, false))).toContain('IR226');
  });

  /** A file is never in a call's JSON, so a file rule goes on the file field's name, taken or not. */
  const onFile = (constraint: Record<string, unknown>, more: Record<string, unknown>[] = []) => checkWith(d => {
    constrain(d, 'signup.cv', constraint, 'cv');
    more.forEach((other, index) => constrain(d, `signup.cv-${index}`, other, 'cv'));
    for (const name of ['signup.cv', ...more.map((_, index) => `signup.cv-${index}`)]) word(d, `constraint.${name}`, 'Pick another file.');
  });

  test('file rules go on a file field, with how many there must be beside them', () => {
    expect(codes(onFile({ rule: 'file-type', types: ['application/pdf', 'image/*'] }))).toEqual([]);
    expect(codes(onFile({ rule: 'file-size', bytes: 2000000 }, [{ rule: 'required' }, { rule: 'max-length', length: 3 }]))).toEqual([]);
    expect(codes(onFile({ rule: 'file-size', bytes: 1 }, [{ rule: 'email' }]))).toEqual(['IR680']);
  });

  test('IR679 a kind of file is a media type, as the browser gives it, and a size is a whole number of bytes', () => {
    for (const constraint of [{ rule: 'file-type', types: [] }, { rule: 'file-type', types: ['.pdf'] }, { rule: 'file-type', types: 'image/*' }, { rule: 'file-type', types: ['*/*'] }, { rule: 'file-size', bytes: 0 }, { rule: 'file-size', bytes: '2MB' }]) {
      expect([constraint, codes(onFile(constraint))]).toEqual([constraint, ['IR679']]);
    }
  });

  test('IR680 a slice holds no files', () => {
    expect(codes(checkWith(d => onTrial(d, { rule: 'file-size', bytes: 10 }, 'message')))).toEqual(['IR680']);
  });

  test('IR626 a constraint named inside another', () => {
    const problems = checkWith(d => {
      d.owners['signup']!.constraints = { ...d.owners['signup']!.constraints, 'signup.age': { rule: 'at-least', min: 1 }, 'signup.age.min.a': { rule: 'at-least', min: 1 } } as never;
    });
    expect(found(problems, 'IR626').where).toContain('constraints.signup.age.min.a');
  });
});
