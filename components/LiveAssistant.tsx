import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Volume2, Loader2, X } from 'lucide-react';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

interface Props {
  onClose: () => void;
}

const LiveAssistant: React.FC<Props> = ({ onClose }) => {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  
  // Audio context refs
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  
  // Cleanup function
  const cleanup = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close();
      inputContextRef.current = null;
    }
    if (outputContextRef.current) {
      outputContextRef.current.close();
      outputContextRef.current = null;
    }
    setActive(false);
    setStatus('idle');
  };

  useEffect(() => {
    return () => cleanup();
  }, []);

  const startSession = async () => {
    try {
      setStatus('connecting');
      
      // Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      inputContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      outputContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      
      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const outputNode = outputContextRef.current!.createGain();
      outputNode.connect(outputContextRef.current!.destination);

      // Connect to Gemini Live
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: "You are Healthguru's voice assistant. Help the user with diet tips, cooking instructions, and motivation. Be concise.",
        },
        callbacks: {
          onopen: () => {
            console.log('Live session opened');
            setStatus('connected');
            setActive(true);

            // Setup Input Processing
            if (!inputContextRef.current || !streamRef.current) return;
            
            const source = inputContextRef.current.createMediaStreamSource(streamRef.current);
            sourceRef.current = source;
            
            // Note: ScriptProcessor is deprecated but widely used for raw PCM access in this context until AudioWorklets are simpler to drop-in without extra files.
            const processor = inputContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              // Convert Float32 to Int16 PCM
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              
              const base64Data = btoa(String.fromCharCode(...new Uint8Array(int16.buffer)));
              
              sessionPromise.then(session => {
                session.sendRealtimeInput({
                  media: {
                    mimeType: 'audio/pcm;rate=16000',
                    data: base64Data
                  }
                });
              });
            };

            source.connect(processor);
            processor.connect(inputContextRef.current.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputContextRef.current) {
              const ctx = outputContextRef.current;
              
              // Decode basic base64 to bytes
              const binaryString = atob(base64Audio);
              const len = binaryString.length;
              const bytes = new Uint8Array(len);
              for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }
              
              // PCM to AudioBuffer
              const dataInt16 = new Int16Array(bytes.buffer);
              const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
              const channelData = buffer.getChannelData(0);
              for (let i = 0; i < dataInt16.length; i++) {
                channelData[i] = dataInt16[i] / 32768.0;
              }

              // Schedule playback
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(outputNode);
              
              const currentTime = ctx.currentTime;
              if (nextStartTimeRef.current < currentTime) {
                nextStartTimeRef.current = currentTime;
              }
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
            }
          },
          onclose: () => {
             console.log('Session closed');
             cleanup();
          },
          onerror: (err) => {
            console.error('Session error', err);
            setStatus('error');
          }
        }
      });
      
    } catch (error) {
      console.error("Failed to start live session:", error);
      setStatus('error');
    }
  };

  const stopSession = () => {
    cleanup();
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {status !== 'idle' && (
         <div className="bg-white p-4 rounded-xl shadow-2xl border border-green-100 w-72 mb-2 animate-in slide-in-from-bottom-5">
            <div className="flex justify-between items-center mb-4">
               <h3 className="font-semibold text-green-800 flex items-center gap-2">
                 <Volume2 size={18} /> Live Voice Mode
               </h3>
               <button onClick={cleanup} className="text-gray-400 hover:text-gray-600">
                 <X size={16} />
               </button>
            </div>
            
            <div className="flex justify-center items-center h-24 bg-green-50 rounded-lg">
                {status === 'connecting' && <Loader2 className="animate-spin text-green-600" size={32} />}
                {status === 'connected' && (
                  <div className="flex gap-1 items-center">
                    <div className="w-1 h-4 bg-green-500 animate-pulse delay-75"></div>
                    <div className="w-1 h-8 bg-green-600 animate-pulse delay-150"></div>
                    <div className="w-1 h-6 bg-green-500 animate-pulse delay-300"></div>
                    <div className="w-1 h-4 bg-green-500 animate-pulse delay-75"></div>
                  </div>
                )}
                {status === 'error' && <span className="text-red-500 text-sm">Connection failed</span>}
            </div>
            
            <p className="text-xs text-center text-gray-500 mt-2">
              {status === 'connected' ? 'Listening...' : status === 'connecting' ? 'Connecting...' : 'Error'}
            </p>
         </div>
      )}

      <button
        onClick={active ? stopSession : startSession}
        className={`p-4 rounded-full shadow-xl transition-all duration-300 flex items-center gap-2 ${
          active 
            ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse' 
            : 'bg-green-600 hover:bg-green-700 text-white'
        }`}
      >
        {active ? <MicOff size={24} /> : <Mic size={24} />}
        {!active && <span className="pr-2 font-medium">Talk to Guru</span>}
      </button>
    </div>
  );
};

export default LiveAssistant;
