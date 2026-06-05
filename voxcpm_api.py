import modal
import io

app = modal.App("voxcpm2-api")

image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install(
        "voxcpm",
        "soundfile",
        "numpy",
        "torch",
        "torchaudio",
    )
    .env({
        "TORCHDYNAMO_DISABLE": "1",
    })
)

with image.imports():
    from voxcpm import VoxCPM
    import soundfile as sf
    import base64
    import torch

@app.cls(
    gpu="A10G",
    image=image,
    timeout=600,
    scaledown_window=300,
)
class VoxCPMService:
    @modal.enter()
    def load_model(self):
        import torch
        # Patch torch.compile to be a no-op
        torch.compile = lambda fn, *args, **kwargs: fn
        self.model = VoxCPM.from_pretrained(
            "openbmb/VoxCPM2",
            load_denoiser=False,
        )

    @modal.fastapi_endpoint(method="POST")
    def generate_speech(self, item: dict):
        import torch
        text = item.get("text", "")
        with torch.inference_mode():
            wav = self.model.generate(
                text=text,
                cfg_value=2.0,
                inference_timesteps=10,
            )
        buffer = io.BytesIO()
        sf.write(buffer, wav, self.model.tts_model.sample_rate, format="WAV")
        audio_b64 = base64.b64encode(buffer.getvalue()).decode()
        return {"audio": audio_b64, "sample_rate": self.model.tts_model.sample_rate}

