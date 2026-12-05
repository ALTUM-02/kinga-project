export const SCAN_FIELDS = `
  id kind label risk verdict summary evidence live createdAt
  findings { weight title detail tip category }
  meta { label value }
  categories { name score }
  tips highlights
`;

export const ANALYZE_EMAIL = `mutation($raw: String!, $live: Boolean) { analyzeEmail(raw: $raw, live: $live) { scan { ${SCAN_FIELDS} } } }`;
export const ANALYZE_SMS = `mutation($text: String!, $sender: String, $live: Boolean) { analyzeSms(text: $text, sender: $sender, live: $live) { scan { ${SCAN_FIELDS} } } }`;
export const ANALYZE_LINK = `mutation($url: String!, $live: Boolean) { analyzeLink(url: $url, live: $live) { scan { ${SCAN_FIELDS} } } }`;
export const ANALYZE_QR = `mutation($content: String!, $live: Boolean) { analyzeQr(content: $content, live: $live) { scan { ${SCAN_FIELDS} } } }`;
export const ANALYZE_APP = `mutation($input: AppInput!) { analyzeApp(input: $input) { scan { ${SCAN_FIELDS} } } }`;
export const ANALYZE_FILE = `mutation($name: String!, $contentBase64: String!, $live: Boolean) { analyzeFile(name: $name, contentBase64: $contentBase64, live: $live) { scan { ${SCAN_FIELDS} } } }`;

export const SCANS = `query($kind: String, $search: String, $limit: Int, $offset: Int) {
  scans(kind: $kind, search: $search, limit: $limit, offset: $offset) { total items { id kind label risk verdict createdAt live } }
}`;
export const SCAN = `query($id: ID!) { scan(id: $id) { ${SCAN_FIELDS} } }`;
export const STATS = `{ stats { total highRisk averageRisk trend lastScanAt byKind { kind count } } }`;
export const DELETE_SCAN = `mutation($id: ID!) { deleteScan(id: $id) { ok } }`;
export const CLEAR_HISTORY = `mutation { clearHistory { deleted } }`;

export const ME = `{ me { id username email } }`;
export const LOGIN = `mutation($username: String!, $password: String!) { login(username: $username, password: $password) { token claimedScans user { id username email } } }`;
export const REGISTER = `mutation($username: String!, $email: String, $password: String!) { register(username: $username, email: $email, password: $password) { token claimedScans user { id username email } } }`;
export const LOGOUT = `mutation { logout { ok } }`;
