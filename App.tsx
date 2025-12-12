import React, { useState, useEffect, useRef } from 'react';
import { AVAILABLE_VOICES, generateSpeech } from './services/geminiService';
import { createWavBlob } from './services/wavUtils';
import { VoiceOption, TTSStatus, GeneratedAudio } from './types';

// Icons
const PlayIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
    <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
  </svg>
);

const PauseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
    <path fillRule="evenodd" d="M6.75 5.25a.75.75 0 01.75-.75H9a.75.75 0 01.75.75v13.5a.75.75 0 01-.75.75H7.5a.75.75 0 01-.75-.75V5.25zm7.5 0A.75.75 0 0115 4.5h1.5a.75.75 0 01.75.75v13.5a.75.75 0 01-.75.75H15a.75.75 0 01-.75-.75V5.25z" clipRule="evenodd" />
  </svg>
);

const DownloadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path fillRule="evenodd" d="M12 2.25a.75.75 0 01.75.75v11.69l3.22-3.22a.75.75 0 111.06 1.06l-4.5 4.5a.75.75 0 01-1.06 0l-4.5-4.5a.75.75 0 111.06-1.06l3.22 3.22V3a.75.75 0 01.75-.75zm-9 13.5a.75.75 0 01.75.75v2.25a1.5 1.5 0 001.5 1.5h13.5a1.5 1.5 0 001.5-1.5V16.5a.75.75 0 011.5 0v2.25a3 3 0 01-3 3H5.25a3 3 0 01-3-3V16.5a.75.75 0 01.75-.75z" clipRule="evenodd" />
  </svg>
);

const SettingsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.212 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const App: React.FC = () => {
  // --- State ---
  const [text, setText] = useState<string>('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(AVAILABLE_VOICES[0].id);
  const [status, setStatus] = useState<TTSStatus>(TTSStatus.IDLE);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioData, setAudioData] = useState<GeneratedAudio | null>(null);
  
  // Audio Element Ref
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Settings Modal State
  const [showSettings, setShowSettings] = useState(false);
  const [tempKey, setTempKey] = useState('');

  // --- Effects ---

  // Load Preferences
  useEffect(() => {
    const savedText = localStorage.getItem('neurospeech_last_text');
    const savedVoice = localStorage.getItem('neurospeech_last_voice');
    const savedKey = localStorage.getItem('neurospeech_api_key');
    
    if (savedText) setText(savedText);
    if (savedVoice && AVAILABLE_VOICES.some(v => v.id === savedVoice)) {
      setSelectedVoiceId(savedVoice);
    }
    if (savedKey) setTempKey(savedKey);

    // Initialize Audio Object
    audioRef.current = new Audio();
    audioRef.current.onended = () => setIsPlaying(false);
    
    // Cleanup
    return () => {
      if (audioData?.url) URL.revokeObjectURL(audioData.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Save Preferences
  useEffect(() => {
    localStorage.setItem('neurospeech_last_text', text);
  }, [text]);

  useEffect(() => {
    localStorage.setItem('neurospeech_last_voice', selectedVoiceId);
  }, [selectedVoiceId]);

  // --- Handlers ---

  const handleGenerate = async () => {
    if (!text.trim()) return;
    
    const key = process.env.API_KEY || localStorage.getItem('neurospeech_api_key');
    if (!key) {
      setShowSettings(true);
      setErrorMessage("Please enter an API Key to start.");
      return;
    }

    setStatus(TTSStatus.GENERATING);
    setErrorMessage(null);
    if (audioData?.url) URL.revokeObjectURL(audioData.url);
    setAudioData(null);
    setIsPlaying(false);

    try {
      const pcmData = await generateSpeech(text, selectedVoiceId);
      const wavBlob = createWavBlob(pcmData);
      const url = URL.createObjectURL(wavBlob);
      
      setAudioData({ blob: wavBlob, url });
      
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
        setIsPlaying(true);
      }
      setStatus(TTSStatus.PLAYING);
    } catch (err: any) {
      setStatus(TTSStatus.ERROR);
      setErrorMessage(err.message || "Failed to generate audio.");
    } finally {
      if (status !== TTSStatus.ERROR) setStatus(TTSStatus.IDLE);
    }
  };

  const togglePlayback = () => {
    if (!audioRef.current || !audioData) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const saveApiKey = () => {
    localStorage.setItem('neurospeech_api_key', tempKey);
    setShowSettings(false);
    setErrorMessage(null);
  };

  const selectedVoice = AVAILABLE_VOICES.find(v => v.id === selectedVoiceId);

  return (
    <div className="relative min-h-screen flex flex-col items-center pt-8 pb-20 px-4 md:px-0 overflow-hidden font-sans">
      
      {/* Background Ambience */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[100px] animate-float opacity-70 pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-teal-600/20 rounded-full blur-[80px] animate-float opacity-70 pointer-events-none" style={{ animationDelay: '2s' }}></div>
      <div className="absolute top-[40%] left-[20%] w-[300px] h-[300px] bg-indigo-600/10 rounded-full blur-[60px] animate-float opacity-50 pointer-events-none" style={{ animationDelay: '4s' }}></div>

      <main className="relative w-full max-w-2xl z-10 flex flex-col gap-6">
        
        {/* Header */}
        <div className="flex justify-between items-center px-2">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-teal-500/20`}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-white">
                <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 001.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 11-1.06-1.06 8.25 8.25 0 000-11.668.75.75 0 010-1.06z" />
                <path d="M15.932 7.757a.75.75 0 011.061 0 6 6 0 010 8.486.75.75 0 01-1.06-1.061 4.5 4.5 0 000-6.364.75.75 0 010-1.06z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                NeuroSpeech
              </h1>
              <p className="text-slate-400 text-xs tracking-wide uppercase font-semibold">AI Voice Generator</p>
            </div>
          </div>
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 hover:text-white transition border border-slate-700 backdrop-blur-md"
          >
            <SettingsIcon />
          </button>
        </div>

        {/* API Settings Modal */}
        {showSettings && (
          <div className="mx-2 bg-slate-900/90 backdrop-blur-xl p-6 rounded-2xl border border-slate-700 shadow-2xl animate-fade-in relative overflow-hidden group">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-500 to-indigo-500"></div>
             <h3 className="text-white font-semibold mb-2 flex items-center gap-2">
                API Configuration
             </h3>
             <p className="text-sm text-slate-400 mb-4 leading-relaxed">
               Enter your Gemini API Key to enable high-quality neural voice generation. 
               Stored locally on your device.
             </p>
             <div className="relative mb-4">
                 <input
                  type="password"
                  value={tempKey}
                  onChange={(e) => setTempKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full bg-black/40 border border-slate-700 rounded-lg py-3 px-4 text-white focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition-all placeholder:text-slate-600 font-mono text-sm"
                 />
             </div>
             <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setShowSettings(false)} 
                  className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={saveApiKey} 
                  className="px-5 py-2 text-sm font-medium bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-400 hover:to-indigo-500 text-white rounded-lg shadow-lg shadow-teal-500/20 transition-all transform active:scale-95"
                >
                  Save Key
                </button>
             </div>
          </div>
        )}

        {/* Main Interface */}
        <div className="bg-slate-900/40 backdrop-blur-md rounded-3xl border border-white/10 shadow-2xl overflow-hidden mx-2 md:mx-0">
          
          {/* Text Input */}
          <div className="relative group">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What should I say?"
              className="w-full h-48 bg-transparent text-xl md:text-2xl text-white p-6 md:p-8 resize-none outline-none placeholder:text-slate-600/70 font-light leading-relaxed transition-all"
              spellCheck={false}
            />
            {/* Character Count / Hint */}
            <div className="absolute bottom-4 right-6 text-xs text-slate-600 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
               {text.length} chars
            </div>
          </div>

          {/* Divider */}
          <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>

          {/* Controls Section */}
          <div className="p-6 md:p-8 bg-black/20">
            
            {/* Voice Carousel */}
            <div className="mb-8">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 block pl-1">
                Select Persona
              </label>
              <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide">
                {AVAILABLE_VOICES.map((voice) => {
                   const isSelected = selectedVoiceId === voice.id;
                   return (
                    <button
                      key={voice.id}
                      onClick={() => setSelectedVoiceId(voice.id)}
                      className={`
                        relative flex-shrink-0 w-32 p-3 rounded-2xl border transition-all duration-300 snap-center group
                        ${isSelected 
                          ? 'bg-slate-800/80 border-teal-500/50 shadow-lg shadow-teal-900/20 scale-100' 
                          : 'bg-slate-800/30 border-white/5 hover:bg-slate-800/50 hover:border-white/10 scale-95 opacity-70 hover:opacity-100'}
                      `}
                    >
                      <div className={`
                        w-12 h-12 mx-auto rounded-full mb-3 flex items-center justify-center text-2xl shadow-inner
                        bg-gradient-to-br ${voice.color}
                        ${isSelected ? 'ring-2 ring-white/20' : 'grayscale group-hover:grayscale-0 transition-all'}
                      `}>
                        {voice.icon}
                      </div>
                      <div className="text-center">
                        <div className={`font-semibold text-sm ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                          {voice.name}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 font-medium tracking-wide">
                          {voice.description}
                        </div>
                      </div>
                      
                      {/* Selection Indicator */}
                      {isSelected && (
                        <div className="absolute inset-0 rounded-2xl border-2 border-teal-500/30 pointer-events-none"></div>
                      )}
                    </button>
                   );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col md:flex-row gap-4 items-center">
               <button
                  onClick={handleGenerate}
                  disabled={status === TTSStatus.GENERATING || !text.trim()}
                  className={`
                    w-full md:flex-1 py-4 rounded-xl font-bold text-white shadow-xl
                    flex items-center justify-center gap-3 transition-all transform active:scale-[0.98]
                    ${status === TTSStatus.GENERATING 
                      ? 'bg-slate-800 cursor-not-allowed opacity-50' 
                      : 'bg-gradient-to-r from-teal-500 via-teal-400 to-indigo-500 hover:shadow-teal-500/30 border border-white/10'}
                  `}
                >
                  {status === TTSStatus.GENERATING ? (
                    <>
                      <svg className="animate-spin h-5 w-5 text-teal-200" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span className="text-teal-100">Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      <span>Generate Speech</span>
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 opacity-80">
                         <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 001.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 11-1.06-1.06 8.25 8.25 0 000-11.668.75.75 0 010-1.06z" />
                      </svg>
                    </>
                  )}
                </button>
            </div>

            {/* Error Message */}
            {errorMessage && (
                <div className="mt-4 bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-xl text-sm flex items-center gap-2 animate-fade-in">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-red-400">
                      <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                    </svg>
                    {errorMessage}
                </div>
            )}
          </div>
        </div>

        {/* Audio Player Card (Slides in) */}
        {audioData && (
          <div className="bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 border border-white/10 shadow-2xl animate-fade-in flex items-center justify-between gap-4 mx-2 md:mx-0 ring-1 ring-white/5">
              
              <div className="flex items-center gap-4 flex-1">
                  <button 
                    onClick={togglePlayback}
                    className={`
                      w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-lg
                      ${isPlaying 
                        ? 'bg-teal-500 text-white shadow-teal-500/40 scale-100' 
                        : 'bg-white text-slate-900 hover:bg-slate-200 scale-95 hover:scale-100'}
                    `}
                  >
                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-white font-semibold text-sm truncate">Generated Audio</h3>
                      <span className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-mono">WAV</span>
                    </div>
                    
                    {/* Visualizer / Progress */}
                    {isPlaying ? (
                      <div className="flex items-end gap-1 h-3">
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                        <div className="w-1 bg-teal-400 rounded-full visualizer-bar"></div>
                      </div>
                    ) : (
                       <p className="text-slate-500 text-xs truncate">Ready for playback</p>
                    )}
                  </div>
              </div>

              <div className="h-8 w-px bg-slate-700/50 hidden sm:block"></div>

              <a 
                href={audioData.url} 
                download={`neurospeech-${selectedVoice?.name}-${Date.now()}.wav`}
                className="flex items-center gap-2 bg-slate-700/50 hover:bg-slate-700 text-white px-4 py-2.5 rounded-xl transition text-xs font-bold border border-white/5"
              >
                <DownloadIcon />
                <span className="hidden sm:inline">Save</span>
              </a>

            </div>
        )}

      </main>
    </div>
  );
};

export default App;