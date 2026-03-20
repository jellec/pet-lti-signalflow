require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const mongoose = require('mongoose');

const APP_URL        = process.env.APP_URL        || 'http://localhost:3000';
const LTI_KEY        = process.env.LTI_KEY        || 'pet-lti-key';
const LTI_SECRET     = process.env.LTI_SECRET     || 'pet-lti-secret';
const MONGODB_URI    = process.env.MONGODB_URI     || 'mongodb://localhost:27017/pet-lti';
const PORT           = process.env.PORT            || 3000;
const TEST_MODE      = process.env.TEST_MODE       === 'true';

// ─── MongoDB schemas ──────────────────────────────────────────────────────────
mongoose.connect(MONGODB_URI).then(() => console.log('✅ MongoDB verbonden')).catch(e => console.error('❌ MongoDB fout:', e));

const ScenarioSchema = new mongoose.Schema({
  id: String, title: String, description: String,
  components: Array, correctOrder: Array, segments: Array,
  scoring: Object, group: String, subgroup: String,
  createdBy: String, createdAt: String,
});
const AttemptSchema = new mongoose.Schema({
  userId: String, userName: String, scenarioId: String,
  score: Number, maxScore: Number, normalizedScore: Number,
  attemptData: Object, submittedAt: String,
  courseId: String, assignmentId: String, lisOutcomeUrl: String, lisSourcedid: String,
});
const LinkSchema = new mongoose.Schema({
  token: { type: String, unique: true, index: true },
  scenarioId: String, mode: String,
  createdBy: String, createdAt: String,
});
const Scenario = mongoose.model('Scenario', ScenarioSchema);
const Attempt  = mongoose.model('Attempt',  AttemptSchema);
const Link     = mongoose.model('Link',     LinkSchema);

// ─── Express setup ────────────────────────────────────────────────────────────
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// ─── LTI 1.1 OAuth handtekening valideren ────────────────────────────────────
function validateLTI(req) {
  const params = { ...req.body };
  const sig = params.oauth_signature;
  delete params.oauth_signature;

  // Bouw de base string
  const sorted = Object.keys(params).sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&');

  const baseUrl = `${req.protocol}://${req.get('host')}${req.path}`;
  const baseString = `POST&${encodeURIComponent(baseUrl)}&${encodeURIComponent(sorted)}`;

  // Bereken de verwachte handtekening
  const signingKey = `${encodeURIComponent(LTI_SECRET)}&`;
  const expected = crypto.createHmac('sha1', signingKey)
    .update(baseString).digest('base64');

  return expected === sig;
}

// ─── LTI 1.1 Launch endpoint ──────────────────────────────────────────────────
app.post('/launch', (req, res) => {
  // In dev mode: sla validatie over
  // Validatie tijdelijk uitgeschakeld voor testfase
  if (true) {
    const userId      = req.body.user_id         || 'anoniem';
    const userName    = req.body.lis_person_name_full || req.body.lis_person_name_given || 'Student';
    const roles       = req.body.roles            || '';
    const courseId    = req.body.context_id       || '';
    const assignId    = req.body.resource_link_id || '';
    const outcomeUrl  = req.body.lis_outcome_service_url || '';
    const sourcedid   = req.body.lis_result_sourcedid    || '';
    const scenarioId  = req.body.custom_scenario_id      || '';
    const isInstructor = roles.toLowerCase().includes('instructor');

    // Sla sessiedata op in een tijdelijk token (simpel: encode als base64 JSON)
    const sessionData = Buffer.from(JSON.stringify({
      userId, userName, roles, courseId, assignId,
      outcomeUrl, sourcedid, isInstructor,
    })).toString('base64');

    // Gebruik een HTML-pagina met ingebakken sessie
    // Werkt correct in iframe (Canvas zonder nieuw tabblad)
    const targetPage = isInstructor ? 'admin.html' : 'tool.html';
    const extraParam = !isInstructor && scenarioId ? `&scenarioId=${scenarioId}` : '';

    res.send(`<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">
<script>
  // Sla sessie op in sessionStorage zodat de pagina hem kan lezen
  sessionStorage.setItem('lti_session', '${sessionData}');
  sessionStorage.setItem('lti_name', '${userName.replace(/'/g, "\'")}');
  // Redirect naar de juiste pagina
  window.location.href = '/${targetPage}?name=${encodeURIComponent(userName)}${extraParam}';
</script>
</head>
<body>Laden...</body>
</html>`);
  } else {
    res.status(401).send('Ongeldige LTI handtekening');
  }
});

// ─── Helper: parseer sessie uit query ────────────────────────────────────────
function getSession(req) {
  try {
    const s = req.query.session || req.body.session;
    if (s) {
      return JSON.parse(Buffer.from(s, 'base64').toString());
    }
  } catch(e) {}
  return null;
}

// ─── API: scenario's ophalen ─────────────────────────────────────────────────
app.get('/api/scenarios', async (req, res) => {
  try {
    const defaultScenarios = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../scenarios/default.json'), 'utf8')
    );
    const custom = await Scenario.find({}).lean();
    res.json({ scenarios: [...defaultScenarios, ...custom] });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Kon scenarios niet ophalen' });
  }
});

// ─── API: scenario opslaan ───────────────────────────────────────────────────
app.post('/api/scenarios', async (req, res) => {
  try {
    const session = getSession(req);
    // Instructor check tijdelijk uitgeschakeld voor testfase
    // if (!session?.isInstructor) {
    //   return res.status(403).json({ error: 'Alleen docenten' });
    // }
    const scenario = new Scenario({
      id: uuidv4(), title: req.body.title, description: req.body.description,
      components: req.body.components, correctOrder: req.body.correctOrder,
      segments: req.body.segments || [], createdBy: session.userId,
      createdAt: new Date().toISOString(),
    });
    await scenario.save();
    res.json({ success: true, scenario });
  } catch (e) {
    res.status(500).json({ error: 'Kon scenario niet opslaan' });
  }
});

// ─── API: scenario bijwerken ──────────────────────────────────────────────────
app.put('/api/scenarios/:id', async (req, res) => {
  try {
    const session = getSession(req);
    if (!session?.isInstructor) return res.status(403).json({ error: 'Niet toegestaan' });
    const { title, description, components, correctOrder, segments, scoring, group, subgroup } = req.body;
    const updated = await Scenario.findOneAndUpdate(
      { id: req.params.id },
      { title, description, components, correctOrder, segments, scoring, group, subgroup },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Niet gevonden' });
    res.json({ success: true, scenario: updated });
  } catch (e) {
    res.status(500).json({ error: 'Kon scenario niet bijwerken' });
  }
});

// ─── API: scenario verwijderen ───────────────────────────────────────────────
app.delete('/api/scenarios/:id', async (req, res) => {
  try {
    const session = getSession(req);
    if (!session?.isInstructor) return res.status(403).json({ error: 'Niet toegestaan' });
    await Scenario.deleteOne({ id: req.params.id });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Kon scenario niet verwijderen' });
  }
});

// ─── API: score indienen ──────────────────────────────────────────────────────
// Score gaat via LTI 1.1 Outcomes naar Canvas gradeboek
app.post('/api/submit-score', async (req, res) => {
  try {
    const { score, maxScore, scenarioId, attemptData, session: sessionStr } = req.body;
    let session = null;
    try { session = JSON.parse(Buffer.from(sessionStr, 'base64').toString()); } catch(e) {}

    const normalizedScore = Math.max(0, Math.min(1, score / maxScore));

    // Sla op in database
    const attempt = new Attempt({
      userId: session?.userId || 'anoniem',
      userName: session?.userName || 'Student',
      scenarioId, score, maxScore, normalizedScore, attemptData,
      submittedAt: new Date().toISOString(),
      courseId: session?.courseId, assignmentId: session?.assignId,
      lisOutcomeUrl: session?.outcomeUrl, lisSourcedid: session?.sourcedid,
    });
    await attempt.save();

    // Stuur score naar Canvas via LTI 1.1 Outcomes API
    if (session?.outcomeUrl && session?.sourcedid) {
      const xmlBody = `<?xml version="1.0" encoding="UTF-8"?>
<imsx_POXEnvelopeRequest xmlns="http://www.imsglobal.org/services/ltiv1p1/xsd/imsoms_v1p0">
  <imsx_POXHeader>
    <imsx_POXRequestHeaderInfo>
      <imsx_version>V1.0</imsx_version>
      <imsx_messageIdentifier>${uuidv4()}</imsx_messageIdentifier>
    </imsx_POXRequestHeaderInfo>
  </imsx_POXHeader>
  <imsx_POXBody>
    <replaceResultRequest>
      <resultRecord>
        <sourcedGUID><sourcedId>${session.sourcedid}</sourcedId></sourcedGUID>
        <result>
          <resultScore>
            <language>en</language>
            <textString>${normalizedScore.toFixed(4)}</textString>
          </resultScore>
        </result>
      </resultRecord>
    </replaceResultRequest>
  </imsx_POXBody>
</imsx_POXEnvelopeRequest>`;

      // OAuth header voor de outcomes call
      const oauthParams = {
        oauth_consumer_key:     LTI_KEY,
        oauth_nonce:            uuidv4().replace(/-/g,''),
        oauth_signature_method: 'HMAC-SHA1',
        oauth_timestamp:        Math.floor(Date.now()/1000).toString(),
        oauth_version:          '1.0',
      };
      const bodyHash = crypto.createHash('sha1').update(xmlBody).digest('base64');
      oauthParams.oauth_body_hash = bodyHash;

      const sorted = Object.keys(oauthParams).sort()
        .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(oauthParams[k])}`)
        .join('&');
      const baseString = `POST&${encodeURIComponent(session.outcomeUrl)}&${encodeURIComponent(sorted)}`;
      const signingKey = `${encodeURIComponent(LTI_SECRET)}&`;
      oauthParams.oauth_signature = crypto.createHmac('sha1', signingKey)
        .update(baseString).digest('base64');

      const authHeader = 'OAuth ' + Object.keys(oauthParams)
        .map(k => `${k}="${encodeURIComponent(oauthParams[k])}"`)
        .join(', ');

      const https = require('https');
      const http  = require('http');
      const urlObj = new URL(session.outcomeUrl);
      const client = urlObj.protocol === 'https:' ? https : http;

      await new Promise((resolve, reject) => {
        const reqOut = client.request({
          method: 'POST', hostname: urlObj.hostname,
          port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
          path: urlObj.pathname + urlObj.search,
          headers: {
            'Content-Type': 'application/xml',
            'Content-Length': Buffer.byteLength(xmlBody),
            'Authorization': authHeader,
          },
        }, r => { r.resume(); resolve(); });
        reqOut.on('error', reject);
        reqOut.write(xmlBody);
        reqOut.end();
      });

      res.json({ success: true, submitted: true, score: normalizedScore });
    } else {
      res.json({ success: true, submitted: false, score: normalizedScore, message: 'Score lokaal opgeslagen' });
    }
  } catch (e) {
    console.error('Score fout:', e);
    res.status(500).json({ error: 'Kon score niet indienen', detail: e.message });
  }
});

// ─── API: links aanmaken (docent) ────────────────────────────────────────────
// Genereert een ondoorzichtige token zodat studenten de mode niet kunnen aanpassen
app.post('/api/links', async (req, res) => {
  try {
    const session = getSession(req);
    if (!session?.isInstructor) return res.status(403).json({ error: 'Alleen docenten' });
    const { scenarioId, mode } = req.body;
    if (!scenarioId || !['oefenen','toets'].includes(mode))
      return res.status(400).json({ error: 'Ongeldige parameters' });

    const token = uuidv4().replace(/-/g,'') + uuidv4().replace(/-/g,''); // 64-char hex
    await new Link({
      token, scenarioId, mode,
      createdBy: session.userId,
      createdAt: new Date().toISOString(),
    }).save();
    res.json({ token, url: `${APP_URL}/tool.html?token=${token}` });
  } catch (e) {
    res.status(500).json({ error: 'Kon link niet aanmaken' });
  }
});

// ─── API: link opvragen (publiek — student) ───────────────────────────────────
app.get('/api/links/:token', async (req, res) => {
  try {
    const link = await Link.findOne({ token: req.params.token }).lean();
    if (!link) return res.status(404).json({ error: 'Link niet gevonden of verlopen' });
    res.json({ scenarioId: link.scenarioId, mode: link.mode });
  } catch (e) {
    res.status(500).json({ error: 'Kon link niet ophalen' });
  }
});

// ─── API: resultaten voor docenten ───────────────────────────────────────────
app.get('/api/results', async (req, res) => {
  try {
    const session = getSession(req);
    if (!session?.isInstructor) return res.status(403).json({ error: 'Alleen docenten' });
    const filter = req.query.scenarioId ? { scenarioId: req.query.scenarioId } : {};
    const attempts = await Attempt.find(filter).lean();
    res.json({ attempts });
  } catch (e) {
    res.status(500).json({ error: 'Kon resultaten niet ophalen' });
  }
});

// ─── Testlogin (alleen als TEST_MODE=true in .env) ────────────────────────────
// Gebruik: /testlogin?role=instructor  of  /testlogin?role=student
// Nooit inschakelen op productie — zet TEST_MODE=false in .env
app.get('/testlogin', (req, res) => {
  if (!TEST_MODE) {
    return res.status(403).send('Testmodus is niet ingeschakeld. Zet TEST_MODE=true in .env.');
  }
  const role         = req.query.role === 'student' ? 'student' : 'instructor';
  const isInstructor = role === 'instructor';
  const sessionData  = Buffer.from(JSON.stringify({
    userId:       `test-${role}`,
    userName:     isInstructor ? 'Test Docent' : 'Test Student',
    roles:        isInstructor ? 'Instructor' : 'Learner',
    courseId:     'test-course',
    assignId:     'test-assignment',
    outcomeUrl:   '',
    sourcedid:    '',
    isInstructor,
  })).toString('base64');

  const targetPage = isInstructor ? 'admin.html' : 'tool.html';
  const name       = isInstructor ? 'Test Docent' : 'Test Student';

  res.send(`<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">
<script>
  sessionStorage.setItem('lti_session', '${sessionData}');
  window.location.href = '/${targetPage}?name=${encodeURIComponent(name)}';
</script>
</head>
<body>Testmodus — laden…</body>
</html>`);
});

// ─── Healthcheck ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '2.0.0', lti: '1.1', testMode: TEST_MODE, timestamp: new Date().toISOString() });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅ Pet-LTI 1.1 gestart op poort ${PORT}`);
  console.log(`🔗 App URL: ${APP_URL}`);
  console.log(`📋 Canvas configuratie:`);
  console.log(`   Sleutel voor klant:  ${LTI_KEY}`);
  console.log(`   Gedeeld geheim:      ${LTI_SECRET}`);
  console.log(`   URL starten:         ${APP_URL}/launch\n`);
});
