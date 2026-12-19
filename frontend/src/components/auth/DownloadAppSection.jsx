import { Download, Smartphone } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';

import { Link } from 'react-router-dom';
import { ANDROID_APP } from '../../utils/appLinks';

/**
 * Download section displayed on the home/auth page for the Android app package.
 */
function DownloadAppSection() {
  return (
    <section aria-label="Download mobile app" className="mt-4">
      <Card className="overflow-hidden border-border/60 bg-card/85">
        <CardContent className="p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-[14px] font-medium text-foreground font-display leading-tight">
                GatherUp for Android
              </h2>
              <p className="text-[12px] text-muted-foreground font-sans mt-0.5">
                Download the Android application package (gatherUp.zip)
              </p>
            </div>
          </div>

          <Button asChild className="w-full">
            <a
              href={ANDROID_APP.url}
              download={ANDROID_APP.filename}
              rel="noopener noreferrer"
            >
              <Download className="w-4 h-4" />
              Download Android App
            </a>
          </Button>
          <Link to="/downloads" className="text-center text-[12px] text-muted-foreground hover:text-foreground transition-[color,background-color,border-color,opacity,transform]">
            More ways to get GatherUp
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}

export default DownloadAppSection;
