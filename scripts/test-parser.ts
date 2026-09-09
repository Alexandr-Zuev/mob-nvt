import { parseWeightFromAscii } from '../src/utils/asciiParser';

const cases: Array<[string, number | null]> = [
  ['123.45kg', 123.45],
  ['123.45', 123.45],
  ['123,45', 123.45],
  ['{"weight":123.45}', 123.45],
  ['ST,GS,67.8', 67.8],
  ['weight: 42', 42],
  ['abc', null],
  ['', null],
];

let ok = true;
for (const [input, expected] of cases) {
  const got = parseWeightFromAscii(input);
  const pass = got === expected;
  if (!pass) ok = false;
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${JSON.stringify(input)} -> ${got} (expected ${expected})`);
}
process.exit(ok ? 0 : 1);
