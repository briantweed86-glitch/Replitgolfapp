import React, { useState, useRef, useEffect } from 'react';
import Layout from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Image as ImageIcon, Video, Upload, Download, Plus, Play, Loader2 } from 'lucide-react';
import { MediaItem } from '@/lib/mockData';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
import media1 from '@assets/stock_images/golf_course_scenic_v_c3500d5d.jpg';
import media2 from '@assets/stock_images/golf_swing_action_sh_774061f9.jpg';
import media3 from '@assets/stock_images/golf_course_scenic_v_41be208d.jpg';
import media4 from '@assets/stock_images/golf_swing_action_sh_f543c729.jpg';
import media5 from '@assets/stock_images/golf_course_scenic_v_5f0b5df5.jpg';

const INITIAL_MEDIA: MediaItem[] = [
  { id: 'm1', type: 'image', url: media1, caption: 'Morning view on hole 4', uploaderId: '1', timestamp: '8:15 AM' },
  { id: 'm2', type: 'image', url: media2, caption: 'Hunter driving on the 7th', uploaderId: '2', timestamp: '9:30 AM' },
  { id: 'm3', type: 'video', url: media3, caption: 'Team 2 celebration (Mock Video)', uploaderId: '3', timestamp: '12:45 PM' }, // Using image as placeholder for video
  { id: 'm4', type: 'image', url: media4, caption: 'Sand trap recovery', uploaderId: '4', timestamp: '1:20 PM' },
  { id: 'm5', type: 'image', url: media5, caption: 'Sunset at the clubhouse', uploaderId: '1', timestamp: '6:00 PM' },
];

export default function Media() {
  const { currentUser } = useUser();
  const { players } = useData();
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(INITIAL_MEDIA);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Simulate upload
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
         const isVideo = file.type.startsWith('video/');
         const newItem: MediaItem = {
             id: `m${Date.now()}`,
             type: isVideo ? 'video' : 'image',
             url: event.target.result as string,
             caption: `Uploaded by ${currentUser?.name || 'Unknown'}`,
             uploaderId: currentUser?.id || '',
             timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
         };
         setMediaItems([newItem, ...mediaItems]);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="flex justify-between items-center mb-6">
             <div>
                <h1 className="text-3xl font-serif font-bold text-primary mb-2">Media Gallery</h1>
                <p className="text-muted-foreground">Photos and videos from the round.</p>
             </div>
             <Button 
               variant="outline" 
               size="sm" 
               className="h-9 text-xs gap-2"
               onClick={() => fileInputRef.current?.click()}
             >
                <Upload size={14} /> Upload
             </Button>
             <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*,video/*"
                onChange={handleFileUpload}
             />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {/* Upload Placeholder */}
            <div 
                className="aspect-square rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center text-muted-foreground cursor-pointer hover:bg-primary/5 hover:border-primary/50 transition-all bg-card/50"
                onClick={() => fileInputRef.current?.click()}
            >
                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center mb-2">
                    <Plus size={20} className="opacity-50" />
                </div>
                <span className="text-xs font-medium">Add Media</span>
            </div>

            {/* Media Items */}
            {mediaItems.map((item) => (
                <Dialog key={item.id}>
                <DialogTrigger asChild>
                    <div 
                        className="aspect-square rounded-xl overflow-hidden relative cursor-pointer group bg-black/5 border border-border shadow-sm"
                        onClick={() => setSelectedMedia(item)}
                    >
                        {item.type === 'video' ? (
                            <>
                            <img src={item.url} alt={item.caption} className="w-full h-full object-cover opacity-90 transition-transform group-hover:scale-105" />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
                                <div className="bg-white/30 backdrop-blur-md p-2.5 rounded-full shadow-lg border border-white/20">
                                    <Play size={18} className="text-white fill-white ml-0.5" />
                                </div>
                            </div>
                            <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1">
                                <Video size={8} /> VIDEO
                            </div>
                            </>
                        ) : (
                            <img src={item.url} alt={item.caption} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                        )}
                        
                        {/* Overlay Gradient */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <p className="text-[10px] text-white font-medium truncate">{item.caption}</p>
                        </div>
                    </div>
                </DialogTrigger>
                <DialogContent className="max-w-3xl p-0 overflow-hidden bg-black/95 border-none text-white">
                    <div className="relative flex flex-col h-[80vh]">
                        <div className="absolute top-2 right-2 z-50">
                            {/* Close is handled by Dialog default */}
                        </div>
                        
                        <div className="flex-1 flex items-center justify-center bg-black relative">
                            {item.type === 'video' ? (
                            <div className="relative w-full h-full flex items-center justify-center">
                                <img src={item.url} className="max-h-full max-w-full object-contain opacity-50" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Play size={64} className="text-white opacity-80" />
                                </div>
                                <p className="absolute bottom-10 text-white/70 text-sm">(Video playback mocked)</p>
                            </div>
                            ) : (
                            <img src={item.url} alt={item.caption} className="max-h-full max-w-full object-contain" />
                            )}
                        </div>

                        <div className="p-4 bg-card/10 backdrop-blur-md border-t border-white/10 flex justify-between items-center">
                            <div>
                            <p className="font-medium text-sm">{item.caption}</p>
                            <p className="text-xs text-white/60">
                                Uploaded by {players.find(p => p.id === item.uploaderId)?.name} • {item.timestamp}
                            </p>
                            </div>
                            <Button size="sm" variant="secondary" className="gap-2" asChild>
                            <a href={item.url} download target="_blank" rel="noopener noreferrer">
                                <Download size={14} /> Download
                            </a>
                            </Button>
                        </div>
                    </div>
                </DialogContent>
                </Dialog>
            ))}
        </div>
      </div>
    </Layout>
  );
}