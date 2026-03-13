import * as React from "react"
import { useUIStore } from "@/store/uiStore"
import { useSocket } from "@/hooks/useSocket"
import { CRTOverlay } from "./CRTOverlay"
import { VideoControls } from "./VideoControls"
import { cn } from "@/lib/utils"

interface VideoPlayerProps {
    src?: string;
    isBroadcaster?: boolean;
    className?: string;
}

export function VideoPlayer({ src, isBroadcaster = false, className }: VideoPlayerProps) {
    const videoRef = React.useRef<HTMLVideoElement>(null)
    const { updateVideoState, connectionStatus } = useUIStore()

    // Mount the socket hook with the videoRef so sync events can manipulate the <video> directly
    const { emitPlay, emitPause, emitSeek } = useSocket(videoRef)

    React.useEffect(() => {
        const video = videoRef.current
        if (!video) return

        const handleTimeUpdate = () => updateVideoState({ currentTime: video.currentTime })
        const handleDurationChange = () => updateVideoState({ duration: video.duration })
        const handlePlay = () => updateVideoState({ isPlaying: true })
        const handlePause = () => updateVideoState({ isPlaying: false })

        video.addEventListener('timeupdate', handleTimeUpdate)
        video.addEventListener('durationchange', handleDurationChange)
        video.addEventListener('play', handlePlay)
        video.addEventListener('pause', handlePause)

        return () => {
            video.removeEventListener('timeupdate', handleTimeUpdate)
            video.removeEventListener('durationchange', handleDurationChange)
            video.removeEventListener('play', handlePlay)
            video.removeEventListener('pause', handlePause)
        }
    }, [updateVideoState])

    // Broadcaster: always show video. Listener: only show when synced
    const showVideo = isBroadcaster ||
        connectionStatus === 'SYNCED' ||
        connectionStatus === 'BROADCASTING'

    // What text to show when no signal
    const noSignalText = isBroadcaster
        ? "LOAD VIDEO SOURCE"
        : connectionStatus === 'CONNECTING'
            ? "AWAITING SIGNAL..."
            : "NO SIGNAL"

    return (
        <div className={cn("relative flex flex-col overflow-hidden bg-black", className)}>

            <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
                <CRTOverlay />

                {/* No-signal overlay */}
                {!showVideo && (
                    <div className="absolute inset-0 flex items-center justify-center z-10 flex-col gap-4">
                        <div className="w-14 h-14 border-4 border-zinc-800 border-t-[#ff003c] rounded-full animate-spin opacity-60" />
                        <span className="font-orbitron text-xs text-zinc-500 tracking-[0.3em] uppercase">
                            {noSignalText}
                        </span>
                    </div>
                )}

                {/* Video element */}
                <video
                    ref={videoRef}
                    className={cn(
                        "w-full h-full object-cover transition-opacity duration-1000",
                        showVideo ? "opacity-100" : "opacity-0"
                    )}
                    src={src || "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"}
                    playsInline
                    loop
                    muted={!isBroadcaster}
                />
            </div>

            <VideoControls
                videoRef={videoRef}
                isBroadcaster={isBroadcaster}
                emitPlay={emitPlay}
                emitPause={emitPause}
                emitSeek={emitSeek}
            />
        </div>
    )
}
