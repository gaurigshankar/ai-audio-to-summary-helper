const { exec } = require("child_process");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

const inputAudioFileName = `mp-interview-jay-wang`;

// Paths
const FFmpeg_PATH = "ffmpeg";  // Ensure ffmpeg is installed
const WHISPER_CLI_PATH = "/opt/homebrew/bin/whisper-cli";  // Adjust if needed
const AUDIO_FILE = path.resolve(__dirname, `inputAudioFiles/${inputAudioFileName}.m4a`);  // Input .m4a file
const WAV_FILE = path.resolve(__dirname, `inputAudioFiles/inputAudioFilesConvertedToWav/${inputAudioFileName}.wav`);  // Output .wav file
const MODEL_PATH = path.resolve(__dirname, "models/ggml-base.en.bin"); // Whisper model
const TRANSCRIPT_FILE = path.resolve(__dirname, `transcripts/${inputAudioFileName}-transcript.txt`); // Output transcript file
const API_URL = "http://localhost:1234/v1/chat/completions"; // API endpoint

// Convert .m4a to .wav
const convertCommand = `${FFmpeg_PATH} -i ${AUDIO_FILE} -ar 16000 -ac 1 -c:a pcm_s16le ${WAV_FILE}`;

exec(convertCommand, (error, stdout, stderr) => {
    if (error) {
        console.error(`FFmpeg Error: ${error.message}`);
        return;
    }
    if (stderr) console.error(`FFmpeg stderr: ${stderr}`);

    console.log("Conversion successful! Running Whisper...");

    // Run Whisper to transcribe audio
    const whisperCommand = `${WHISPER_CLI_PATH} -m ${MODEL_PATH} -f ${WAV_FILE} --language en`;

    exec(whisperCommand, (error, stdout, stderr) => {
        if (error) {
            console.error(`Whisper Error: ${error.message}`);
            return;
        }
        if (stderr) console.error(`Whisper stderr: ${stderr}`);

        console.log("Transcription complete! Saving to file...");

        // Save transcript to file
        fs.writeFileSync(TRANSCRIPT_FILE, stdout.trim(), "utf8");
        console.log(`Transcript saved to: ${TRANSCRIPT_FILE}`);

        // Now upload the transcript to the API
        uploadTranscript(TRANSCRIPT_FILE);
    });
});

// Function to upload transcript as an attachment
function uploadTranscript(filePath) {
    const formData = new FormData();
    formData.append("file", fs.createReadStream(filePath)); // Attach file
    formData.append(
        "data",
        JSON.stringify({
            model: "deepseek-r1-distill-llama-8b",
            messages: [
                { role: "system", content: "You are provided with a audio transcript filecontent, with which you can summarize and answer users question" },
                { role: "user", content: "Please provide a detailed summary of the meeting, highlighting key discussion points, decisions made, and relevant outcomes or next steps. Please provide your answers in markdown format" },
                { role: "user", content: ""}
            ],
            temperature: 0.7,
            max_tokens: -1,
            stream: false
        })
    );

    axios
        .post(API_URL, formData, {
            headers: {
                ...formData.getHeaders(), // Necessary for multipart/form-data
            },
        })
        .then((response) => {
            console.log("API Response:", response.data);
        })
        .catch((error) => {
            console.error("API Error:", error.response ? error.response.data : error.message);
        });
}
