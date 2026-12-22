import test from 'node:test';
import assert from 'node:assert/strict';
import { hide } from '../hide.mjs';

// All made up. Keys are joined from pieces so scanners don't mistake this file for a leak.
const join = (...parts) => parts.join('');
const SECRETS = [
  ['my password is sunshine and i forget it','sunshine'],
  ['password: butterscotch please','butterscotch'],
  ['Password : "two words" ok','two words'],
  ['SESSION_SECRET=correcthorse broke','correcthorse'],
  ['the api key: abcdefghijkl does not','abcdefghijkl'],
  ['"apiKey": "marigoldmarigold"','marigold'],
  ['clientSecret: marigoldtea','marigoldtea'],
  ['client_secret=marigold','marigold'],
  ['postgres://admin:marigold@db.example.net:5432/app','marigold'],
  ['Cookie: sid=marmalade; theme=dark and it','marmalade'],
  ['Authorization: Bearer abcdefghijklmnop and','abcdefghij'],
  ["-H 'Authorization: Basic c2FtOnRlYQ=='",'c2Ft'],
  ['+1 (415) 555-0132 if','555-0132'],
  ['+44 20 7946 0958','7946'],
  ['call 98765 43210 now','98765'],
  ['phone is 555-0132','0132'],
  ['open /Users/sampleuser/Client Files/merger plan.docx and read','merger'],
  ['/Users/sampleuser/Client Files/x','sampleuser'],
  ['C:\\Users\\sampleuser\\My Docs\\plan.docx now','sampleuser'],
  ['tax ABCDE1234F rejects','ABCDE1234F'],
  ['GB82 WEST 1234 5698 7654 32 before','WEST'],
  ['card 4111 1111 1111 1111 ok','4111'],
  ['ssn 078-05-1120','1120'],
  ['passport number is X1234567','1234567'],
  ['sam.o+x@example.co.uk','sam.o'],
  ['pay sam@okhdfcbank','sam@'],
  ['https://sam:tea@example.com/a?token=zz9','tea'],
  ['see example.com/a?token=marigold&x=1','marigold'],
  ['changed my password to marigold yesterday','marigold'],
  ['seed phrase is apple tea horse lamp chair','lamp'],
  ['the password for the vps is marigold','marigold'],
  ['otp is 482913','482913'],
  ['creds: sam / marigold','marigold'],
  [join('gh','p_','a'.repeat(36)),'aaaa'],
  [join('sk-','ant-','abcdefghijklmnopqrst'),'abcdef'],
  [join('sk-','proj-','abcdefghijklmnopqrst'),'abcdef'],
  [join('AK','IA','ABCDEFGHIJKLMNOP'),'ABCDEF'],
  [join('sb','p_','abcdefabcdef12345678'),'abcdef'],
  [join('ey','JhbGciOi.','eyJzdWIi.','abc_def'),'JhbG'],
  ['git@github.com:sampleuser/secretrepo.git','secretrepo'],
  ['pass=marigold','marigold'],
  ['AWS_SECRET_ACCESS_KEY = "abc/def+ghi"','def'],
  ['NEXT_PUBLIC_SUPABASE_ANON_KEY=marigold','marigold'],
  ['550e8400-e29b-41d4-a716-446655440000','e29b'],
  ['account number 00123456789','123456'],
  ['token xyz_12345','12345'],
  ['pwd marigold1','marigold1'],
];
const ORDINARY = [
  'my password is wrong again and i hate it',
  'the password is not working',
  'i forgot my password so i made a tea',
  'password managers are weird',
  'the password field should be bigger',
  'make the token limit 4096 please',
  'max_tokens: 4096',
  'the secret: be patient',
  'the secret is that nobody reads it',
  'the secret is consistency',
  'the secret to good posts is honesty',
  'in 2024 2025 2026 we grew',
  'on 2026-10-24 12:30 we shipped',
  'version 3.1415926535 of pi',
  'server is 192.168.100.101',
  '1,000,000,000 users',
  'raised 25000000 dollars',
  'the key is to ship fast',
  'key: value pairs are easy',
  'a tokenizer for tokens',
  'bearer authentication is confusing',
  'cookie recipes are great',
  'this cookie: chocolate chip',
  'my-2026-launch-plan-for-founders',
  'src/components/Button.tsx is broken',
  'and/or either/or',
  'pin it to the top',
  'passport control was slow',
  'the account is 3 years old',
  'a private key moment in my life',
  'session was great',
  'login page looks odd',
  'i passed the test 2 times',
  'what is an api key anyway',
  'api keys are expensive',
  'change the password to something better',
  'reset password to continue',
  'auth: how does it work?',
  'note: ship on friday',
  'iphone 15 pro max 256gb',
  'call it 10 20 30',
  'he said "secret" and left',
  'the token: a love story',
  'pass the salt',
];

test('passwords made only of letters are hidden', () => {
  for (const said of ['my password is sunshine', 'password: sunshine', 'password=sunshine', 'the passcode was sunshine', 'changed my password to sunshine', '"password": "sunshine"']) assert.ok(!hide(said).text.includes('sunshine'), said);
});
for (const [said, secret] of SECRETS) test(`hides: ${said.slice(0, 24)}`, () => {
  const { text, count } = hide(said);
  assert.ok(!text.includes(secret) && count > 0, text);
  assert.equal(hide(text).text, text, 'hiding twice changes nothing');
});
test('a private key is hidden, even cut off', () => {
  const key = join('-----BEGIN RSA PRIV', 'ATE KEY-----\nabcdef\nghijkl');
  assert.ok(!/abcdef|ghijkl/.test(hide(key).text + hide(`${key}\n-----END RSA KEY-----\nafter`).text));
});
test('ordinary sentences are left alone', () => { for (const said of ORDINARY) assert.equal(hide(said).text, said); });
test('odd input is quick', () => {
  for (const piece of ['a', '/Users/sam ', '1 ', 'password ', 'A_', 'x-', 'a.', 'a=b;']) {
    const start = Date.now();
    hide(piece.repeat(1500 / piece.length));
    assert.ok(Date.now() - start < 500, piece);
  }
});
