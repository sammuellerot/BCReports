const express = require('express');
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Proxy token request to Azure AD
app.post('/api/token', async (req, res) => {
  try {
    const { tenantId, clientId, clientSecret } = req.body;
    if (!tenantId || !clientId || !clientSecret) {
      return res.status(400).json({ error: 'Missing tenantId, clientId or clientSecret' });
    }
    const r = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://api.businesscentral.dynamics.com/.default'
      })
    });
    const d = await r.json();
    res.status(r.status).json(d);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Proxy all BC API GET requests
app.get('/api/bc', async (req, res) => {
  try {
    const { tenantId, env, path: bcPath } = req.query;
    if (!tenantId || !env || !bcPath) {
      return res.status(400).json({ error: 'Missing tenantId, env or path' });
    }
    const forward = new URLSearchParams(req.query);
    forward.delete('tenantId');
    forward.delete('env');
    forward.delete('path');
    const qs = forward.toString();
    const url = `https://api.businesscentral.dynamics.com/v2.0/${tenantId}/${env}/api/v2.0/${bcPath}${qs ? '?' + qs : ''}`;
    const r = await fetch(url, {
      headers: {
        Authorization: req.headers.authorization,
        Accept: 'application/json'
      }
    });
    const d = await r.json();
    res.status(r.status).json(d);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log('\n  BC P&L Report running at http://localhost:3000\n');
});
