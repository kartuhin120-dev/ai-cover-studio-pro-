const http = require('http');

const PORT = process.env.PORT || 3000;
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN || '';

const htmlPage = `
<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Cover Studio Pro</title>
  <style>
    :root { --bg: #0f172a; --card: #1e293b; --accent: #8b5cf6; --text: #f8fafc; }
    body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); margin: 0; padding: 20px; display: flex; justify-content: center; }
    .container { max-width: 650px; width: 100%; background: var(--card); padding: 28px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    h1 { margin-top: 0; text-align: center; background: linear-gradient(90deg, #a78bfa, #f472b6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .group { margin-bottom: 18px; }
    label { display: block; margin-bottom: 6px; font-weight: 600; font-size: 14px; color: #cbd5e1; }
    input, select, button { width: 100%; padding: 12px; border-radius: 8px; border: 1px solid #334155; background: #0f172a; color: white; font-size: 15px; box-sizing: border-box; }
    button { background: var(--accent); border: none; font-weight: bold; cursor: pointer; margin-top: 10px; transition: 0.2s; }
    button:hover { background: #7c3aed; }
    button:disabled { background: #475569; cursor: not-allowed; }
    .status { margin-top: 15px; padding: 12px; border-radius: 8px; background: #0f172a; text-align: center; font-size: 14px; display: none; }
    audio { width: 100%; margin-top: 15px; display: none; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🎙️ AI Cover Studio Pro</h1>

    <div class="group">
      <label>১. অরিজিনাল গান আপলোড করুন (.mp3 / .wav)</label>
      <input type="file" id="songFile" accept="audio/*">
    </div>

    <div class="group">
      <label>২. ভয়েস মডেল সিলেক্ট করুন (Male / Female / Custom RVC)</label>
      <select id="voiceType" onchange="toggleCustomRvc()">
        <option value="male_pro">Realistic Male Studio Vocal</option>
        <option value="female_pro">Realistic Female Studio Vocal</option>
        <option value="custom_rvc">Custom RVC Model (.zip / .pth URL)</option>
      </select>
    </div>

    <div class="group" id="customRvcBox" style="display:none;">
      <label>Custom RVC Model Link (.zip বা .pth ডাইরেক্ট লিংক)</label>
      <input type="url" id="rvcUrl" placeholder="https://huggingface.co/.../model.zip">
    </div>

    <div class="group">
      <label>৩. মিউজিক স্টাইল ও মুড (Prompt ছাড়াই)</label>
      <select id="genreStyle">
        <option value="original">Original Instrumental (Clean Mix)</option>
        <option value="lofi">Lo-Fi Chill & Rain Vibe</option>
        <option value="hiphop">Modern Hip-Hop / Trap Beat</option>
        <option value="acoustic">Acoustic Unplugged</option>
      </select>
    </div>

    <div class="group">
      <label>৪. পিচ অ্যাডজাস্টমেন্ট (Pitch Shift: -12 থেকে +12)</label>
      <input type="number" id="pitch" value="0" min="-12" max="12">
    </div>

    <button id="generateBtn" onclick="startCover()">✨ AI Cover তৈরি করুন</button>

    <div class="status" id="statusBox"></div>
    <audio id="resultAudio" controls></audio>
  </div>

  <script>
    function toggleCustomRvc() {
      const val = document.getElementById('voiceType').value;
      document.getElementById('customRvcBox').style.display = (val === 'custom_rvc') ? 'block' : 'none';
    }

    async function startCover() {
      const fileInput = document.getElementById('songFile');
      const statusBox = document.getElementById('statusBox');
      const btn = document.getElementById('generateBtn');
      const audioPlayer = document.getElementById('resultAudio');

      if (!fileInput.files.length) {
        alert('দয়া করে প্রথমে একটি গান (.mp3) সিলেক্ট করুন!');
        return;
      }

      btn.disabled = true;
      statusBox.style.display = 'block';
      statusBox.innerText = '⏳ গানটি আপলোড ও প্রসেস হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন।';
      audioPlayer.style.display = 'none';

      try {
        const reader = new FileReader();
        reader.readAsDataURL(fileInput.files[0]);
        reader.onload = async () => {
          const payload = {
            audioBase64: reader.result,
            voiceType: document.getElementById('voiceType').value,
            rvcUrl: document.getElementById('rvcUrl').value,
            genreStyle: document.getElementById('genreStyle').value,
            pitch: parseInt(document.getElementById('pitch').value) || 0
          };

          const res = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          const data = await res.json();
          if (data.error) {
            statusBox.innerText = '❌ এরর: ' + data.error;
          } else {
            statusBox.innerText = '✅ আপনার AI Cover তৈরি হয়ে গেছে!';
            audioPlayer.src = data.audioUrl;
            audioPlayer.style.display = 'block';
          }
          btn.disabled = false;
        };
      } catch (err) {
        statusBox.innerText = '❌ সার্ভার কানেকশন সমস্যা হয়েছে।';
        btn.disabled = false;
      }
    }
  </script>
</body>
</html>
`;

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(htmlPage);
  }

  if (req.method === 'POST' && req.url === '/api/generate') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', async () => {
      try {
        const { audioBase64, voiceType, rvcUrl, genreStyle, pitch } = JSON.parse(body);

        if (!REPLICATE_API_TOKEN) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Render Environment-এ REPLICATE_API_TOKEN সেট করা নেই!' }));
        }

        const replicateRes = await fetch('https://api.replicate.com/v1/predictions', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + REPLICATE_API_TOKEN,
            'Content-Type': 'application/json',
            'Prefer': 'wait'
          },
          body: JSON.stringify({
            version: "0a9c7c558af4c0f20667c1bd1260ce32a2879944a0b33443fb221e3dfe1821fe",
            input: {
              song_input: audioBase64,
              rvc_model: voiceType === 'custom_rvc' ? 'CUSTOM' : (voiceType === 'female_pro' ? 'Ariana' : 'Drake'),
              custom_rvc_model_download_url: voiceType === 'custom_rvc' ? rvcUrl : undefined,
              pitch_change: pitch,
              index_rate: 0.5,
              filter_radius: 3,
              rms_mix_rate: 0.25,
              protect: 0.33,
              output_format: "mp3"
            }
          })
        });

        const prediction = await replicateRes.json();

        if (prediction.error) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: prediction.error }));
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ audioUrl: prediction.output }));

      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(\`AI Cover Studio Pro running on port \${PORT}\`);
});
