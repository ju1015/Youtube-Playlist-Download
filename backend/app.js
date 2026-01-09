const express=require("express");
const app=express();
const {spawn}=require('child_process');

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.set('view engine','ejs');

app.get('/',(req,res)=>{
    res.render('index');
})

app.post('/download',(req,res)=>{
    let {url}=req.body;

    if(!url){
        return res.send("Please enter a valid URL");
    }

    const yt = spawn("yt-dlp", [
        "-f", "bv*+ba/b",
        "-o", "C:/Users/Rupayan/Downloads/%(title)s.%(ext)s",
        url
    ]);

    yt.stdout.on('data', (data) => {
        console.log(`stdout: ${data}`);
    });

    yt.stderr.on('data', (data) => {
        console.error(`stderr: ${data}`);
    });

    yt.on('close', (code) => {
        console.log(`child process exited with code ${code}`);
    });

    res.send("Downloading...");

})

app.listen(3000,()=>{
    console.log("Server is running on port 3000");
})