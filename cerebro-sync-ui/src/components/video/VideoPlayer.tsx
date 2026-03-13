import * as React from "react"
import { useUIStore } from "@/store/uiStore"
import { useSocket } from "@/hooks/useSocket"
import { AudioPlayer } from "@/components/audio/AudioPlayer"
import { CRTOverlay } from "./CRTOverlay"
import { VideoControls } from "./VideoControls"
import { cn } from "@/lib/utils"
import {
    requestMediaStream,
    stopMediaStream,
    attachStreamToVideo,
    detachStreamFromVideo,
} from "@/lib/mediaManager"

interface VideoPlayerProps {
    src?: string;
    isBroadcaster?: boolean;
    className?: string;
}

export function VideoPlayer({ src, isBroadcaster = false, className }: VideoPlayerProps) {
    const videoRef = React.useRef<HTMLVideoElement>(null)
    const mediaStreamRef = React.useRef<MediaStream | null>(null)
    const { updateVideoState, connectionStatus, broadcastType, videoSource, videoSourceFile, sessionTerminated } = useUIStore()

    // Mount the socket hook with the videoRef so sync events can manipulate the <video> directly
    const { emitPlay, emitPause, emitSeek } = useSocket(videoRef)

    // ── Initialize media stream for broadcaster ────────────────────
    React.useEffect(() => {
        if (!isBroadcaster || !broadcastType || sessionTerminated) return

        // For video broadcast with file source, handle file playback
        if (broadcastType === 'video' && videoSource === 'file' && videoSourceFile) {
            try {
                // Create URL for file and set as video source
                const fileURL = URL.createObjectURL(videoSourceFile)
                if (videoRef.current) {
                    videoRef.current.src = fileURL
                }
                console.log('[VIDEO] File video source initialized')

                return () => {
                    // Cleanup
                    URL.revokeObjectURL(fileURL)
                    if (videoRef.current) {
                        videoRef.current.src = ''
                    }
                }
            } catch (error) {
                console.error('[VIDEO] Failed to load video file:', error)
                alert(`Failed to load video file: ${error instanceof Error ? error.message : String(error)}`)
            }
            return
        }

        // For camera source or audio, request media stream
        const initMediaStream = async () => {
            try {
                console.log(`[VIDEO] Requesting ${broadcastType} media stream...`)
                const stream = await requestMediaStream(broadcastType)
                mediaStreamRef.current = stream

                // For video broadcast with camera, attach the stream to the video element
                if (broadcastType === 'video' && videoSource === 'camera' && videoRef.current) {
                    attachStreamToVideo(videoRef.current, stream)
                }

                console.log('[VIDEO] Media stream initialized successfully')
            } catch (error) {
                console.error('[VIDEO] Failed to initialize media stream:', error)
                // Show error to user (can be enhanced with toast notification)
                alert(`Failed to access ${broadcastType}: ${error instanceof Error ? error.message : String(error)}`)
            }
        }

        initMediaStream()

        // Cleanup: stop media stream when component unmounts or broadcast ends
        return () => {
            if (mediaStreamRef.current) {
                detachStreamFromVideo(videoRef.current)
                stopMediaStream(mediaStreamRef.current)
                mediaStreamRef.current = null
            }
        }
    }, [isBroadcaster, broadcastType, videoSource, videoSourceFile, sessionTerminated])

    React.useEffect(() => {
        const video = videoRef.current
        if (!video || broadcastType === 'audio') return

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
    }, [updateVideoState, broadcastType])

    // If audio mode, show AudioPlayer instead
    if (broadcastType === 'audio') {
        return (
            <div className={cn("relative flex flex-col overflow-hidden bg-black", className)}>
                <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
                    <CRTOverlay />
                    <AudioPlayer isBroadcaster={isBroadcaster} mediaStream={mediaStreamRef.current} />
                </div>
            </div>
        )
    }

    // Video mode
    // Broadcaster: always show video. Listener: only show when synced
    const showVideo = isBroadcaster ||
        connectionStatus === 'SYNCED' ||
        connectionStatus === 'BROADCASTING'

    // What text to show when no signal
    const noSignalText = isBroadcaster
        ? "INITIALIZING CAMERA..."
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
                    src={!isBroadcaster ? (src || "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4") : undefined}
                    playsInline
                    loop={!isBroadcaster}
                    muted={!isBroadcaster}
                    autoPlay={isBroadcaster}
                />
            </div>

            {broadcastType === 'video' && (
                <VideoControls
                    videoRef={videoRef}
                    isBroadcaster={isBroadcaster}
                    emitPlay={emitPlay}
                    emitPause={emitPause}
                    emitSeek={emitSeek}
                />
            )}
        </div>
    )
}
