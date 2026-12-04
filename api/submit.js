const GITHUB_REPO = process.env.GITHUB_REPO || 'JeedimetlaCharan704/fwd-project-submissions';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  try {
    const body = req.body || {};
    const {
      studentName,
      rollNo,
      lgNumber,
      branch,
      phone,
      teamMembers,
      projectTitle,
      domain,
      abstractText,
      projectLink,
      githubLink,
      fileData,
      fileName
    } = body;

    if (!studentName || !rollNo || !lgNumber || !projectTitle) {
      return res.status(400).json({
        success: false,
        message: 'Name, Roll Number, LG Number, and Project Title are required.'
      });
    }

    const rawLg = String(lgNumber).trim().toUpperCase();
    const lgMatch = rawLg.match(/^(?:LG[\s\-_]*)?(\d{1,2})$/);
    const normalizedLg = lgMatch ? `LG ${lgMatch[1].padStart(2, '0')}` : (rawLg.startsWith('LG') ? rawLg : `LG ${rawLg}`);

    if (!GITHUB_TOKEN) {
      return res.status(500).json({
        success: false,
        message: 'Server error: GITHUB_TOKEN environment variable is not configured.'
      });
    }

    let fileUrl = null;
    let savedFileName = null;

    // 1. Upload report document if attached
    if (fileData && fileName) {
      const cleanRoll = rollNo.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
      const cleanName = `${cleanRoll}_${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const base64Content = fileData.includes(',') ? fileData.split(',')[1] : fileData;

      const fileUploadRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/uploads/${cleanName}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${GITHUB_TOKEN}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Vercel-FWD-Portal',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: `Upload FWD report for ${rollNo}: ${fileName}`,
          content: base64Content
        })
      });

      if (fileUploadRes.ok) {
        fileUrl = `https://github.com/${GITHUB_REPO}/raw/main/uploads/${cleanName}`;
        savedFileName = fileName;
      }
    }

    // 2. Fetch current submissions.json & SHA
    const getRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/data/submissions.json`, {
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'Vercel-FWD-Portal'
      }
    });

    let currentList = [];
    let currentSha = null;

    if (getRes.ok) {
      const data = await getRes.json();
      currentSha = data.sha;
      const content = Buffer.from(data.content, 'base64').toString('utf8');
      try {
        currentList = JSON.parse(content || '[]');
      } catch (e) {
        currentList = [];
      }
    }

    // 3. Construct submission record
    const newSubmission = {
      id: 'FWD-' + Date.now().toString(36).toUpperCase(),
      submittedAt: new Date().toISOString(),
      studentName: studentName.trim(),
      rollNo: rollNo.trim().toUpperCase(),
      lgNumber: normalizedLg,
      branch: (branch || 'CSE-DS').trim(),
      phone: (phone || '').trim(),
      teamMembers: (teamMembers || '').trim(),
      projectTitle: projectTitle.trim(),
      domain: (domain || 'Full-Stack Web Development').trim(),
      abstractText: (abstractText || '').trim(),
      projectLink: (projectLink || '').trim(),
      githubLink: (githubLink || '').trim(),
      fileUrl: fileUrl,
      fileName: savedFileName
    };

    currentList.unshift(newSubmission);

    // 4. Update submissions.json on GitHub
    const updatedContentBase64 = Buffer.from(JSON.stringify(currentList, null, 2), 'utf8').toString('base64');

    const updateRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/data/submissions.json`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'Vercel-FWD-Portal',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: `Add FWD submission: ${newSubmission.studentName} (${newSubmission.rollNo})`,
        content: updatedContentBase64,
        sha: currentSha
      })
    });

    if (!updateRes.ok) {
      const errText = await updateRes.text();
      throw new Error(`GitHub Commit Error: ${errText}`);
    }

    return res.status(200).json({
      success: true,
      message: 'Full-Stack / Frontend Web Development project submitted successfully!',
      submission: newSubmission,
      totalCount: currentList.length
    });

  } catch (error) {
    console.error('FWD Submission error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while submitting.'
    });
  }
};
