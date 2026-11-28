const GITHUB_REPO = process.env.GITHUB_REPO || 'JeedimetlaCharan704/fwd-project-submissions';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const headers = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'Vercel-FWD-Portal'
    };
    if (GITHUB_TOKEN) {
      headers['Authorization'] = `Bearer ${GITHUB_TOKEN}`;
    }

    const apiRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/data/submissions.json?ref=main`, {
      headers
    });

    if (apiRes.ok) {
      const data = await apiRes.json();
      const content = Buffer.from(data.content, 'base64').toString('utf8');
      const submissions = JSON.parse(content || '[]');
      return res.status(200).json({
        success: true,
        count: submissions.length,
        submissions: submissions
      });
    }

    const rawUrl = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/data/submissions.json?t=${Date.now()}`;
    const rawRes = await fetch(rawUrl);
    if (rawRes.ok) {
      const submissions = await rawRes.json();
      return res.status(200).json({
        success: true,
        count: submissions.length,
        submissions: submissions
      });
    }

    return res.status(200).json({ success: true, count: 0, submissions: [] });
  } catch (error) {
    console.error('Error in /api/submissions:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
