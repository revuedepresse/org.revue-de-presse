// Where a source gives up on a type: `as`, `any` and `unknown`, read from the
// syntax tree so that prose and strings are not mistaken for code.
//
// Three forms are the way to prove a type, and are not reported: `as const`,
// the parameter of a guard (`(value: unknown): value is X`), and the variable
// of a `catch`.

const KEYWORDS = { TSAnyKeyword: 'any', TSUnknownKeyword: 'unknown' };

const isConst = ({ typeAnnotation: type }) =>
  type.type === 'TSTypeReference' && type.typeName.name === 'const';

const isGuard = (node) => {
  const answer = node.returnType ?? node.typeAnnotation;
  return answer?.typeAnnotation?.type === 'TSTypePredicate';
};

const walk = (node, found) => {
  if (Array.isArray(node)) {
    for (const one of node) walk(one, found);
    return;
  }
  if (node === null || typeof node !== 'object') return;

  const line = node.loc?.start.line;
  if (node.type in KEYWORDS) found.push({ keyword: KEYWORDS[node.type], line });
  if (node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion') {
    if (isConst(node)) return walk(node.expression, found);
    found.push({ keyword: 'as', line: node.typeAnnotation.loc.start.line });
  }

  const proves = isGuard(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key.endsWith('Comments') || key === 'errors' || key === 'tokens') continue;
    if (node.type === 'CatchClause' && key === 'param') continue;
    if (proves && (key === 'params' || key === 'parameters')) {
      for (const one of value) {
        if (one.typeAnnotation?.typeAnnotation?.type !== 'TSUnknownKeyword') walk(one, found);
      }
      continue;
    }
    walk(value, found);
  }
};

/** Each use in one file, as `{ keyword, line, text }`. */
const typeKeywordsIn = (source, file, { parse, babelParse }) => {
  const scripts = [];
  if (file.endsWith('.vue')) {
    const { descriptor } = parse(source, { filename: file });
    for (const block of [descriptor.script, descriptor.scriptSetup]) {
      if (block) scripts.push({ code: block.content, from: block.loc.start.line - 1 });
    }
  } else {
    scripts.push({ code: source, from: 0 });
  }

  const lines = source.split('\n');
  return scripts.flatMap(({ code, from }) => {
    const typescript = ['typescript', { dts: file.endsWith('.d.ts') }];
    const tree = babelParse(code, {
      sourceType: 'module',
      plugins: [typescript, 'decorators-legacy', ...(file.endsWith('.tsx') ? ['jsx'] : [])],
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
    });
    const found = [];
    walk(tree.program, found);
    return found.map(({ keyword, line }) => ({
      keyword,
      line: line + from,
      text: (lines[line + from - 1] ?? '').trim(),
    }));
  });
};

module.exports = { typeKeywordsIn };
