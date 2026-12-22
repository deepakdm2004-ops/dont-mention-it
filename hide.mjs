// Hides things that look secret before your chats are shown to you or your AI.
// A net, not a guarantee: names, private stories and unusual secrets get through.

const VALUE = `(?:"[^"\\n]+"|'[^'\\n]+'|\`[^\`\\n]+\`|[^\\s"'\`]+)`;
// "my password is wrong" is a complaint. "my password is sunshine" is a password.
const TALK = new Set(`a about access after again all already also always an and annoying any anything as asked at bad be because been before being
broken but by case changed clear compromised confusing continue correct different disabled easy empty enabled encrypted enough every everywhere
exactly expired expiring exposed fine for from get gone good hard hashed here hidden how i if important in incorrect insecure invalid is it its just
kept leaked like log login long lost make missing my needed never new no not nothing now of off ok okay old on only optional or our out plain
probably protected public really required reset right safe same saved secure sent set shared short shown so some something still stored
strong stupid supposed terrible that the their then there this to too true false null undefined unchanged unique unknown updated use used valid
very visible wait was weak what when where which why with working wrong you your`.split(/\s+/));
const bare = v => v.replace(/^["'`]|["'`]$/g, '').replace(/[.,;:!?)\]}]+$/, '');
const isTalk = v => !/^["'`]/.test(v) && TALK.has(bare(v).toLowerCase());
const mixed = v => /\d/.test(v) && /[a-z]/i.test(v);

function luhn(digits) {
  let sum = 0;
  [...digits].reverse().forEach((c, i) => { let n = Number(c); if (i % 2 && (n *= 2) > 9) n -= 9; sum += n; });
  return sum % 10 === 0;
}
function looksLikeNumber(found) {
  const digits = found.replace(/\D/g, '');
  if (/^\d+\.\d+$/.test(found) || /^\d{1,3}(\.\d{1,3}){3}$/.test(found)) return false;        // a decimal, an ip address
  if (/^(19|20)\d\d([-. /]\d{1,2}){2}/.test(found)) return false;                             // a date
  if (/^((19|20)\d\d\D+)+(19|20)\d\d$/.test(found)) return false;                             // a run of years
  return digits.length >= 9 || (found.startsWith('+') && digits.length >= 8);
}

const ROOT = String.raw`(?:~|\/(?:Users|home|Volumes|private|root|mnt|media|tmp|var|opt|etc))\/`;
const PIECE = String.raw`(?:\\ |[^\s\/"'\x60<>])`;
const FOLDERS = String.raw`(?:${PIECE}+(?: ${PIECE}+){0,3}\/)*`;
const FILE = String.raw`(?:${PIECE}+(?: ${PIECE}+){0,3}\.[a-z0-9]{1,5}\b|${PIECE}*)`;
const NAMES = String.raw`pass(?:word|wd|code|phrase|(?=\s*=))|pwd|secret|token|api[ _-]?key|access[ _-]?key|private[ _-]?key|signing[ _-]?key|encryption[ _-]?key|service[ _-]?role(?:[ _-]?key)?|credentials?|connection[ _-]?string|database[ _-]?url|session[ _-]?id|cookie(?=\s*=)`;

// [what to look for, what to put there]. A function returns undefined to leave the words alone.
const RULES = [
  [/-----BEGIN[\s\S]*?(?:-----END[^\n]*|$)/g, '[hidden]'],
  // Headers, however they were pasted.
  [/\b((?:proxy-)?authorization)(["']?\s*[:=]\s*["']?)(?:(?:bearer|basic|digest|token|aws4-hmac-sha256)\s+)?[^\s"']+/gi, (m, a, b) => `${a}${b}[hidden]`],
  [/\b(set-cookie|cookie)(["']?\s*:\s*["']?)[^\s=;]+=[^\s;"']*(?:;\s*[^\s=;]+=[^\s;"']*)*/gi, (m, a, b) => `${a}${b}[hidden]`],
  [/\bbearer\s+([\w.~+/=-]{12,})/gi, (m, v) => mixed(v) || v.length >= 24 ? 'bearer [hidden]' : undefined],
  // Addresses. Web links keep only the site's name.
  [/\b(?!https?:|file:)[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>]*:[^\s"'`<>@]*@[^\s"'`<>]+/gi, '[hidden]'],
  [/\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sqlserver|clickhouse|libsql):\/\/[^\s"'`<>]+/gi, '[hidden]'],
  [/\bfile:\/\/[^\s"'`<>]+/gi, '[file]'],
  [/\bhttps?:\/\/([^\s/?#"'`<>]+)[^\s"'`<>]*/gi, (m, host) => `[link: ${host.slice(host.lastIndexOf('@') + 1).replace(/^www\./i, '').replace(/[).,;!]+$/, '')}]`],
  [/\bgit@[\w.-]+:\S+/g, '[link]'],
  [/([?&#](?:[\w-]*(?:token|key|secret|password|signature|session|auth)[\w-]*|sig|code|state)=)[^\s&#"'`<>]+/gi, (m, a) => `${a}[hidden]`],
  // Keys with a shape of their own.
  [/\b(?:sk|pk|rk|whsec|rzp)[-_](?:live|test|ant|proj|or|svcacct|admin)?[-_]?[\w-]{12,}/g, '[hidden]'],
  [/\b(?:gh[pousr]_|github_pat_|glpat-|xox[a-z]-|xapp-|sbp_|sb_secret_|sb_publishable_|npm_|hf_|vc[a-z]?_|vercel_|dop_v1_|ya29\.|SG\.|AIza|1\/\/0)[\w.-]{10,}/g, '[hidden]'],
  [/\b(?:AKIA|ASIA|AROA|AIDA)[A-Z0-9]{12,}\b/g, '[hidden]'],
  [/\beyJ[\w-]{6,}(?:\.[\w-]+){1,4}/g, '[hidden]'],
  [/\b\d{6,}-[a-z0-9]{10,}\.apps\.googleusercontent\.com\b/gi, '[hidden]'],
  // NAME=value, "name": "value", and MY_SECRET_THING=value.
  [new RegExp(String.raw`(\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_?(?:KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASS|PWD|PIN|CREDENTIALS?|AUTH|DSN|SALT|COOKIE|URL|URI)(?:_[A-Z0-9]+)*\s*=\s*)(${VALUE})`, 'g'), (m, a) => `${a}[hidden]`],
  [new RegExp(String.raw`([\w.-]*(?:${NAMES})(?![a-rt-z])[\w-]*["']?\s*(?:=>|=|:)\s*)(${VALUE})`, 'gi'), (m, a, v) => {
    if (isTalk(v) || /^\[/.test(v) || /^["']?\w*tokens\b/i.test(a)) return;
    const said = /:\s+$/.test(a) && !/pass|pwd/i.test(a) && !/^["'`]/.test(v) && !/["']\s*:/.test(a);
    return said && /^[a-z]{1,7}$/i.test(bare(v)) ? undefined : `${a}[hidden]`;
  }],
  // Said out loud: "my password is sunshine", "changed the pin to 4821".
  [new RegExp(String.raw`\b((?:pass|seed |recovery |secret )phrase (?:is|was)\s+)([^\n.,;]+)`, 'gi'), (m, a, v) => isTalk(v.split(' ')[0]) || v.startsWith('[') ? undefined : `${a}[hidden]`],
  [new RegExp(String.raw`\b((?:pass(?:word|wd|code|phrase)|pwd|otp|pin(?: code)?|secret key|api[ _-]?key|access[ _-]?key|access token|secret token)\s+(?:for [\w .-]{1,30}? )?(?:is|was|are|will be)\s+(?:now\s+)?)(${VALUE})`, 'gi'), (m, a, v) => isTalk(v) || v.startsWith('[') ? undefined : `${a}[hidden]`],
  [new RegExp(String.raw`\b((?:chang|set|reset|updat|switch)\w*\s+(?:\w+\s+){0,3}(?:password|passcode|pin|pwd)\s+to\s+)(${VALUE})`, 'gi'), (m, a, v) => isTalk(v) || v.startsWith('[') ? undefined : `${a}[hidden]`],
  [new RegExp(String.raw`\b((?:password|passcode|pwd|secret|token|api[ _-]?key)\s+)(${VALUE})`, 'gi'), (m, a, v) => v.startsWith('[') || !(mixed(bare(v)) || /\w[@#$%^&*_!]\w/.test(bare(v)) || /^\d{4,}$/.test(bare(v))) ? undefined : `${a}[hidden]`],
  [/\b((?:pin|otp|cvv|cvc|(?:verification|security|login|2fa|one[- ]time) code)(?: (?:is|was|code|number))*\s*[:=]?\s*)\d{3,8}\b/gi, (m, a) => `${a}[hidden]`],
  [/\b((?:creds|credentials|login details)\s*(?:are|[:=])\s*)([^\n\s]+)([^\n]*)/gi, (m, a, v) => isTalk(v) || v.startsWith('[') ? undefined : `${a}[hidden]`],
  // Money and papers.
  [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g, m => mixed(m) && /\d{4}/.test(m) ? '[account]' : undefined],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[account]'],
  [/\b((?:account|acct|a\/c|routing|sort code|iban|swift|ifsc)(?: (?:number|no|num|#))?\.?(?:\s*[:=#]\s*| is | )#?)(\d[\d -]{3,}\d)/gi, (m, a) => `${a}[account]`],
  [/\b(?:\d[ -]?){12,18}\d\b/g, m => luhn(m.replace(/\D/g, '')) ? '[card]' : undefined],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[id]'],
  [/\b\d{3}-\d{2}-\d{4}\b/g, '[id]'],
  [/\b((?:passport|ssn|social security|national id|tax id|aadhaar|aadhar|driving licen[cs]e|driver'?s licen[cs]e|licen[cs]e)(?: (?:number|no|num|#))?\.?(?:\s*[:=#]\s*| is | ))([A-Z0-9][A-Z0-9 -]*\d[A-Z0-9-]*)/gi, (m, a, v) => v.replace(/\D/g, '').length >= 5 ? `${a}[id]` : undefined],
  // People.
  [/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu, '[email]'],
  [/\b[\w.-]{2,}@(?:ok\w+|upi|ybl|ibl|axl|paytm|apl|\w*bank)\b/gi, '[account]'],
  [/\b((?:phone|mobile|cell|whatsapp)\b[^\n\d]{0,14})(\(?\d[\d ().-]{5,}\d)/gi, (m, a) => `${a}[number]`],
  [/(?<![\w.])(?:\+|\()?\d(?:[ ().-]{0,3}\d){7,}(?!\w)/g, m => looksLikeNumber(m) ? '[number]' : undefined],
  // Where things live on this computer.
  [new RegExp(`(["'\`])${ROOT}[^"'\`\\n]*\\1`, 'g'), '[file]'],
  [new RegExp(`(?<![\\w.])${ROOT}${FOLDERS}${FILE}`, 'gi'), '[file]'],
  [/(?:\b[A-Z]:\\|\\\\[\w.-]+\\)(?:[^\s\\"'`]+(?: [^\s\\"'`]+){0,3}\\)*(?:[^\s\\"'`]+(?: [^\s\\"'`]+){0,3}\.[a-z0-9]{1,5}\b|[^\s"'`]*)/gi, '[file]'],
  // Anything long and random. Slugs made of ordinary words stay.
  [/(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}(?![\w-])/gi, m => m.split(/[-_]/).some(p => p.length >= 8 && mixed(p)) || /^[0-9a-f-]+$/i.test(m) ? '[hidden]' : undefined],
  [/(?<![\w+/=])(?=[\w+/]*\d)(?=[\w+/]*[a-z])(?=[\w+/]*[A-Z])[\w+/]{32,}={0,2}/g, m => m.split('/').some(p => p.length >= 16 && mixed(p)) ? '[hidden]' : undefined],
];

export function hide(text) {
  let count = 0;
  for (const [find, put] of RULES) text = text.replace(find, (...m) => {
    const now = typeof put === 'string' ? put : put(...m);
    if (now === undefined || now === m[0]) return m[0];
    count++;
    return now;
  });
  return { text, count };
}
