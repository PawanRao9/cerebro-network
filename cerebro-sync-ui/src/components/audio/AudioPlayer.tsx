import * as React from "react"
import { motion } from "framer-motion"
import { Volume2, Mic, MicOff } from "lucide-react"
import { TerminalText } from "@/components/ui/terminal-text"

interface AudioPlayerProps {
    isBroadcaster?: boolean
    mediaStream?: MediaStream | null
}

export function AudioPlayer({ isBroadcaster = false, mediaStream }: AudioPlayerProps) {
    const [volume, setVolume] = React.useState(70)
    const [isMuted, setIsMuted] = React.useState(false)
    const audioRef = React.useRef<HTMLAudioElement>(null)

    // Attach media stream to audio element if broadcaster
    React.useEffect(() => {
        if (!isBroadcaster || !mediaStream || !audioRef.current) return

        try {
            audioRef.current.srcObject = mediaStream
            audioRef.current.play().catch((err) => {
                console.warn('[AUDIO] Failed to play audio:', err)
            })
        } catch (error) {
            console.error('[AUDIO] Failed to attach media stream:', error)
        }
    }, [isBroadcaster, mediaStream])

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newVolume = parseInt(e.target.value, 10)
        setVolume(newVolume)
        if (audioRef.current) {
            audioRef.current.volume = newVolume / 100
        }
    }

    const toggleMute = () => {
        if (audioRef.current) {
            if (isMuted) {
                audioRef.current.volume = volume / 100
                setIsMuted(false)
            } else {
                audioRef.current.volume = 0
                setIsMuted(true)
            }
        }
    }

    return (
        <div className="w-full h-full bg-gradient-to-b from-black/60 to-black/80 flex flex-col items-center justify-center p-8">
            <audio ref={audioRef} className="hidden" />

            {/* Visualization Container */}
            <motion.div
                className="mb-8 flex items-center justify-center gap-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
            >
                {Array.from({ length: 12 }).map((_, i) => (
                    <motion.div
                        key={i}
                        className="w-1 bg-gradient-to-t from-[#00ff9f] to-[#00ff9f]/60 rounded-full"
                        animate={{
                            height: ["24px", "48px", "32px", "56px", "40px"],
                        }}
                        transition={{
                            duration: 0.6,
                            delay: i * 0.08,
                            repeat: Infinity,
                            repeatType: "reverse",
                        }}
                    />
                ))}
            </motion.div>

            {/* Status Text */}
            <motion.div
                className="text-center mb-8"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
            >
                <h2 className="text-2xl md:text-3xl font-orbitron font-bold text-white mb-2 tracking-widest">
                    {isBroadcaster ? "AUDIO BROADCAST ACTIVE" : "AUDIO STREAM RECEIVED"}
                </h2>
                <TerminalText className="text-sm text-[#00ff9f] flex items-center justify-center gap-2">
                    <span className="w-2 h-2 bg-[#00ff9f] rounded-full animate-pulse" />
                    SIGNAL LIVE
                </TerminalText>
            </motion.div>

            {/* Audio Controls */}
            <motion.div
                className="w-full max-w-sm bg-black/40 rounded-lg border border-[#00ff9f]/30 p-6"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
            >
                {/* Volume Control */}
                <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                        <TerminalText className="text-xs text-[#00ff9f]/60 uppercase tracking-wider">
                            Volume Level
                        </TerminalText>
                        <TerminalText className="text-sm text-[#00ff9f]">{volume}%</TerminalText>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={volume}
                        onChange={handleVolumeChange}
                        className="w-full h-2 bg-[#00ff9f]/20 rounded-lg appearance-none cursor-pointer accent-[#00ff9f]"
                        style={{
                            background: `linear-gradient(to right, #00ff9f 0%, #00ff9f ${volume}%, rgba(0,255,159,0.2) ${volume}%, rgba(0,255,159,0.2) 100%)`,
                        }}
                    />
                </div>

                {/* Mute Button */}
                <div className="flex gap-3">
                    <button
                        onClick={toggleMute}
                        className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg border border-[#00ff9f]/30 hover:border-[#00ff9f]/60 hover:bg-[#00ff9f]/10 transition-all duration-300 group"
                    >
                        {isMuted ? (
                            <>
                                <MicOff className="w-5 h-5 text-[#ff003c] group-hover:drop-shadow-[0_0_8px_#ff003c]" />
                                <TerminalText className="text-sm text-[#ff003c]">MUTED</TerminalText>
                            </>
                        ) : (
                            <>
                                <Mic className="w-5 h-5 text-[#00ff9f] group-hover:drop-shadow-[0_0_8px_#00ff9f]" />
                                <TerminalText className="text-sm text-[#00ff9f]">UNMUTED</TerminalText>
                            </>
                        )}
                    </button>
                </div>
            </motion.div>

            {/* Signal Indicator */}
            <motion.div
                className="mt-8 text-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
            >
                <div className="flex items-center justify-center gap-2 mb-3">
                    <Volume2 className="w-4 h-4 text-[#00ff9f]/60" />
                    <TerminalText className="text-xs text-[#00ff9f]/40">AUDIO STREAM STABLE</TerminalText>
                </div>
                <div className="flex gap-1 justify-center">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <motion.div
                            key={i}
                            className="w-1 h-3 bg-[#00ff9f] rounded-sm"
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{
                                duration: 1.5,
                                delay: i * 0.2,
                                repeat: Infinity,
                            }}
                        />
                    ))}
                </div>
            </motion.div>
        </div>
    )
}
