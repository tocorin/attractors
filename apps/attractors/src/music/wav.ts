export function encodeWav(buffer: AudioBuffer): Blob {
    const channels = Math.min(2, buffer.numberOfChannels);
    const sampleCount = buffer.length * channels;
    const bytesPerSample = 2;
    const arrayBuffer = new ArrayBuffer(44 + sampleCount * bytesPerSample);
    const view = new DataView(arrayBuffer);
    const channelData = Array.from({ length: channels }, (_, i) => buffer.getChannelData(i));

    writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + sampleCount * bytesPerSample, true);
    writeString(view, 8, "WAVE");
    writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
    view.setUint16(32, channels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, "data");
    view.setUint32(40, sampleCount * bytesPerSample, true);

    let offset = 44;
    for (let frame = 0; frame < buffer.length; frame++) {
        for (let channel = 0; channel < channels; channel++) {
            const sample = Math.max(-1, Math.min(1, channelData[channel][frame]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
            offset += bytesPerSample;
        }
    }
    return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, text: string): void {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

export function downloadWav(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
