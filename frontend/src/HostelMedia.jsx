
import { useEffect, useRef, useState } from 'react';
import { Viewer } from '@photo-sphere-viewer/core';
import '@photo-sphere-viewer/core/index.css';
import './HostelMedia.css';

function getVideoEmbedUrl(url) {
  if (!url) return '';

  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes('youtu.be')) {
      return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
    }

    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.includes('/embed/')) return url;

      const videoId = parsed.searchParams.get('v');

      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
    }

    return '';
  } catch {
    return '';
  }
}

export default function HostelMedia({ hostel }) {
  const [activeTab, setActiveTab] = useState('tour');
  const viewerContainer = useRef(null);
  const viewerInstance = useRef(null);

  const tourUrl = hostel?.tour_url || '';
  const videoUrl = hostel?.video_url || '';
  const youtubeUrl = getVideoEmbedUrl(videoUrl);

  useEffect(() => {
    if (activeTab !== 'tour' || !tourUrl || !viewerContainer.current) {
      return;
    }

    viewerInstance.current = new Viewer({
      container: viewerContainer.current,
      panorama: tourUrl,
      navbar: [
        'zoom',
        'move',
        'fullscreen'
      ],
      defaultZoomLvl: 50,
      mousewheel: true
    });

    return () => {
      if (viewerInstance.current) {
        viewerInstance.current.destroy();
        viewerInstance.current = null;
      }
    };
  }, [activeTab, tourUrl]);

  return (
    <div className="hostel-media">

      <h2>{hostel?.name || 'Hostel Room'}</h2>

      <p className="media-subtitle">
        Explore the hostel before booking your stay.
      </p>

      <div className="media-tabs">
        <button
          className={activeTab === 'tour' ? 'active' : ''}
          onClick={() => setActiveTab('tour')}
        >
          360° Virtual Tour
        </button>

        <button
          className={activeTab === 'video' ? 'active' : ''}
          onClick={() => setActiveTab('video')}
        >
          Room Video
        </button>
      </div>

      {activeTab === 'tour' && (
        <section className="media-section">
          <h3>Explore the room in 360°</h3>

          {tourUrl ? (
            <div
              ref={viewerContainer}
              className="tour-viewer"
            />
          ) : (
            <div className="media-empty">
              <h3>360° tour not uploaded yet</h3>
              <p>
                The hostel admin needs to upload a 360° panoramic
                room image.
              </p>
            </div>
          )}

          <p className="media-help">
            Drag the image to look around. Use the controls to zoom
            and view the room in full screen.
          </p>
        </section>
      )}

      {activeTab === 'video' && (
        <section className="media-section">
          <h3>Hostel Room Walkthrough</h3>

          {videoUrl ? (
            youtubeUrl ? (
              <iframe
                className="hostel-video"
                src={youtubeUrl}
                title="Hostel room walkthrough"
                allow="accelerometer; autoplay; clipboard-write;
                encrypted-media; gyroscope; picture-in-picture;
                web-share"
                allowFullScreen
              />
            ) : (
              <video
                className="hostel-video"
                src={videoUrl}
                controls
                playsInline
                preload="metadata"
              >
                Your browser does not support video playback.
              </video>
            )
          ) : (
            <div className="media-empty">
              <h3>Room video not uploaded yet</h3>
              <p>
                The hostel admin needs to upload a room walkthrough
                video.
              </p>
            </div>
          )}

          <p className="media-help">
            Watch the room walkthrough to see the beds, furniture
            and facilities.
          </p>
        </section>
      )}

    </div>
  );
}
