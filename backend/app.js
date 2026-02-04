const express=require("express");
const app=express();
const {spawn}=require('child_process');

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.set('view engine','ejs');

let cachedVideos=[];
const path = require("path");

const DOWNLOAD_DIR = path.join(
  "C:",
  "Users",
  "Rupayan",
  "Downloads"
);
let progressClients = [];

function getPlaylistVideos(url) {
  return new Promise((resolve, reject) => {
    const ytdlp = spawn("yt-dlp", [
      "--js-runtimes", "node",
      "-j",
      url
    ]);

    let videos = [];
    let index = 0;
    let buffer = "";

    function handleData(data){
      console.log(data)
      buffer += data.toString();

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.trim().startsWith("{")) continue;

        const video = JSON.parse(line);

        videos.push({
          index: index++,
          id: video.id,
          title: video.title,
          thumbnail: video.thumbnail
        });
        //console.log("hello : "+video)
        console.log("hello"+JSON.stringify(videos, null, 2));
      }
    }
    
    ytdlp.stdout.on("data",handleData);
    ytdlp.stderr.on("data",handleData);

    ytdlp.on("close", () => {
        resolve(videos);
    });

    ytdlp.on("error", reject);
  });
}

function downloadSingleVideo(video) {
  return new Promise((resolve, reject) => {
    const videoUrl = `https://www.youtube.com/watch?v=${video.id}`;

    const ytdlp = spawn("yt-dlp", [
      "--js-runtimes", "node",
      // download best streams
      "-f", "bv*+ba/b",

      // 🔥 force Windows-compatible output
      "--recode-video", "mp4",
      "--audio-format", "aac",
      "--progress",
      "--newline",
      "-o", path.join(DOWNLOAD_DIR, "%(title)s.%(ext)s"),
      videoUrl
    ]);

    

    ytdlp.stderr.on("data", data => {
       const text = data.toString();

      // yt-dlp prints progress like: " 45.3%"
      const percentMatch = text.match(/(\d+\.\d+)%/);

      if (percentMatch) {
        const percent = percentMatch[1];

        // 🔥 SEND TO ALL CONNECTED USERS
        progressClients.forEach(res => {
          res.write(`data: ${percent}\n\n`);
        });
      }

    });

    ytdlp.stdout.on("data", data => {
      console.log(data.toString());
    });

    ytdlp.on("close", () => {
      progressClients.forEach(res => {
        res.write(`data: completed\n\n`);
      });
      resolve();
    });

    ytdlp.on("error", reject);
  });
}


app.get('/',(req,res)=>{
    res.render('index');
})

app.post('/download',async (req,res)=>{
    console.log('Hi')
    const url = req.body.url;
    if (!url) {
        return res.status(400).json({ error: "URL required" });
    }

    const videos = await getPlaylistVideos(url);
    cachedVideos=videos
    res.render("chooseVideos",{videos});
})

app.post('/startDownload', async (req, res) => {
  const start = parseInt(req.body.start);
  const end = parseInt(req.body.end);

  if (
    isNaN(start) ||
    isNaN(end) ||
    start < 0 ||
    end >= cachedVideos.length ||
    start > end
  ) {
    return res.status(400).send("Invalid range");
  }

  res.redirect("/progressPage");

  // 🔥 Download sequentially (safe)
  for (let i = start; i <= end; i++) {
    const video = cachedVideos[i];
    console.log("Downloading:", video.title);
    await downloadSingleVideo(video);
  }

  console.log("All downloads completed");
});

app.get("/progress", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  progressClients.push(res);

  req.on("close", () => {
    progressClients = progressClients.filter(c => c !== res);
  });
});

app.get("/progressPage", (req, res) => {
  res.render("progress");
});



app.listen(3000,()=>{
    console.log("Server is running on port 3000");
})