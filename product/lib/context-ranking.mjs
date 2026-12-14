import {affirmativeRequestClauses} from './request-scope.mjs';

// Expand colloquial task descriptions to phrases in the publisher's metadata.
// Gates still run on the original request. No profile names a skill or bypasses
// an exclusion. Keep expansions narrow enough to explain the match verbatim.
const aliases = [
  [/\b(?:web ?design|websites?|web ?pages?|landing page|homepage|front ?end|ui|ux)\b/, /\b(?:build|make|design|redesign|create|layout|beautiful|polish\w*|interface|style|styling)\b/, 'interface art direction'],
  [/\b(?:app|dashboard|screens?)\b/, /\b(?:beautiful|visual|polish\w*|layout|redesign|typography)\b/, 'interface art direction'],
  [/\b(?:app|application|saas|software|full stack)\b/, /\b(?:build|implement|code|develop|create)\b/, 'implement feature'],
  [/\b(?:web|website|webpage|site|front ?end|browser)\b/, /\b(?:slow|speed|faster|performance|bottleneck|lcp|inp|cls)\b/, 'web performance optimization'],
  [/\b(?:bugs?|buggy|crash(?:ed|es|ing)?|debug(?:ging)?|flaky|stack ?trace|exception|segfault)\b/, 'bug diagnosis'],
  [/\b(?:startup|business|venture)\b/, /\b(?:plan|validate|test|validation|feasibility|viable|viability|de risk)\b/, 'venture thesis'],
  [/\b(?:launch|positioning|position|market)\b/, /\b(?:campaign|product|startup|brand|business|strategy)\b/, 'go to market'],
  [/\b(?:vacations?|holidays?|itinerary|sightseeing|layover|staycation)\b/, 'travel itinerary'],
  [/\b(?:resume|résumé|cv|cover letter|interview)\b/, /\b(?:hiring manager|job|position|apply|applying|prepare|role|application)\b/, 'job application'],
  [/\b(?:excel|xlsx|spreadsheets?)\b/, /\b(?:formulas?|formulae|cells?|recalculate|workbook)\b/, 'formula preserving'],
  [/\b(?:csv|tsv|dataset|spreadsheet|workbook|data|xlsx)\b/, /\b(?:analyse|analyze|summarise|summarize|inspect|median|average|aggregate)\b/, 'data analysis'],
  [/\bessays?\b/, /\b(?:write|draft|revise|edit|compose)\b/, 'article writing'],
  [/\b(?:social media|linkedin|instagram|facebook|tiktok)\b/, /\b(?:posts?|share|content|draft|publish|write)\b/, 'editorial content'],
  [/\b(?:pptx|powerpoint|pitch deck|slide deck|presentation)\b/, 'rendered slides'],
  [/\b(?:movies?|videos?|films?)\b/, /\b(?:direct|plan|produce|make|create|storyboard)\b/, 'storyboard camera'],
  [/\b(?:podcast|voiceover|voice over|mixing|soundtrack)\b/, /\b(?:edit|editing|music|mix|audio|narration|sound)\b/, 'speech intelligibility'],
  [/\b(?:draw|create|make|generate|illustrate|design)\b/, /\b(?:picture|images?|illustrations?|artwork|posters?|logos?)\b/, 'image generation'],
  [/\b(?:payments?|charges?|charged|billing|transactions?)\b/, /\b(?:twice|duplicates?|duplicated|double)\b/, 'incident triage'],
  [/\b(?:payments?|charges?|charged|billing|transactions?)\b/, /\b(?:retry|retries|backoff|idempoten\w*)\b/, 'retry delay'],
  [/\b(?:rate limit|429|throttl\w*)\b/, /\b(?:api|backoff|retry|retries|quotas?|http|provider)\b/, 'api rate limit'],
  [/\b(?:deploy|launch|ship|publish)\b/, /\b(?:app|software|production|build|project|service|package)\b/, 'release readiness'],
  [/\b(?:multi agent|parallel|concurrent|multiple)\b/, /\b(?:agents?|subagents?|workers?)\b/, 'parallel agent'],
  [/\b(?:mcp|model context protocol)\b/, /\b(?:server|tools?|connector|contract|integration|conformance)\b/, 'mcp tool contract'],
  [/\b(?:react|jsx)\b/, /\b(?:app|component|render|rerender|state|performance|slow|hooks?)\b/, 'react render'],
  [/\b(?:context|prompt|tokens?)\b/, /\b(?:budget|limit|trim|shrink|reduce|too long|cost|overflow)\b/, 'agent context budgeting'],
  [/\bskills?\b/, /\b(?:github|upstream|third party|install|adding|latest|update|updates|permissions)\b/, 'upstream skill revisions'],
  [/\b(?:what can you do|which skills|what skills|list capabilities)\b/, 'skill catalog'],
];

const normalize = value => (value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
const contains = (text, phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ');
const generic = new Set('what why where who when best would should could you your mine their give just get which about fix very well good new only then now out need please help across after before'.split(' '));

export function contextRanking(query) {
  const clauses = affirmativeRequestClauses(query).map(normalize).map(clause =>
    clause.split(/\b(?:do not|don t|never|avoid|no need to) (?:make|creat\w*|writ\w*|draft\w*|generat\w*|publish\w*|produc\w*|install\w*|updat\w*|analy[sz]\w*)\b/)[0].trim()).filter(Boolean);
  const phrases = aliases.filter(row => clauses.some(clause =>
    row.slice(0, -1).every(test => test.test(clause)))).map(row => row.at(-1));
  const live = clauses.join(' ');
  const literal = normalize(query);
  return {
    terms: live.split(' ').filter(word => !generic.has(word)).join(' '),
    signals(item) {
      const title = normalize(item.id);
      const exact = literal === title || (item.title && literal === normalize(item.title));
      const fields = [title, ...item.triggers.map(normalize)];
      const expansions = phrases.filter(phrase => fields.some(field => contains(field, phrase)));
      const direct = fields.filter(field => field.includes(' ') && clauses.some(clause =>
        contains(clause, field) || (clause.includes(' ') && contains(field, clause))))
        .sort((a, b) => a.length - b.length)[0];
      const reasons = [];
      if (exact) reasons.push('Exact skill name');
      else if (direct) reasons.push('Phrase match: ' + direct);
      if (expansions.length) reasons.push('Related task wording: ' + expansions.join(', '));
      // Bounded, explainable ranking weights, not confidence or quality metrics.
      const score = (exact ? 100 : direct ? 27 : 0) + (expansions.length ? 90 : 0);
      return {score, exact, reasons};
    },
  };
}
