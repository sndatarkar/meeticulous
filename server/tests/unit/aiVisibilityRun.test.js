const { csvCell, scoreAnswer, doneKeys, csvLine, monthIST } = require('../../scripts/aiVisibilityRun');

const facts = { aliases: ['meeticulous', 'meeticulous.com'], competitors: ['Calendly', 'Topmate', 'Cal.com'] };
const prompt = { id: 'UPI-01', target_page: '/features/payments' };

describe('aiVisibilityRun', () => {
  test('scores mention, our citation, target page and competitors', () => {
    const s = scoreAnswer({
      text: 'Try Meeticulous or Topmate. Calendly has no UPI.',
      urls: ['https://www.meeticulous.com/features/payments/', 'https://topmate.io/x', 'https://topmate.io/x'],
    }, prompt, facts);
    expect(s).toMatchObject({ brand_mentioned: true, citation_present: true, target_cited: true });
    expect(s.cited_urls).toHaveLength(2);
    expect(s.competitors_mentioned).toEqual(['Calendly', 'Topmate']);
  });

  test('picks up markdown links written in the answer text', () => {
    const s = scoreAnswer({ text: 'See [Pricing](https://meeticulous.com/pricing). Also https://topmate.io/.', urls: [] }, { id: 'P', target_page: '/pricing' }, facts);
    expect(s).toMatchObject({ citation_present: true, target_cited: true });
    expect(s.cited_urls).toEqual(['https://meeticulous.com/pricing', 'https://topmate.io/']);
  });

  test('no false mention from a substring, and no target means null', () => {
    const s = scoreAnswer({ text: 'Be meticulous with Cal.com.', urls: [] }, { id: 'X', target_page: null }, facts);
    expect(s).toMatchObject({ brand_mentioned: false, citation_present: false, target_cited: null });
    expect(s.competitors_mentioned).toEqual(['Cal.com']);
  });

  test('csv escaping and resume keys round-trip', () => {
    expect(csvCell('a, "b"')).toBe('"a, ""b"""');
    expect(csvCell(['x', 'y'])).toBe('x | y');
    const line = csvLine({ run_date: '2027-01-01', engine: 'claude', model: 'm', prompt_id: 'IND-01', notes: 'has, comma' });
    expect([...doneKeys(`header\n${line}\n`)]).toEqual(['claude|IND-01']);
  });

  test('month is IST', () => {
    expect(monthIST(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01');
  });
});
