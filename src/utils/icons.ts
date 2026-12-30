import {
  createIcons,
  AlertTriangle, Apple, ArrowDown10, ArrowLeft, ArrowRightCircle, BookOpen,
  Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronUp, Clock,
  Cloud, CloudUpload, Copy, Database, Disc, Download,
  Eraser, FileAudio, FileText, FileUp, FolderPlus, Hand,
  HardDrive, Headphones, Highlighter, KeyRound, Keyboard, Layers,
  LayoutGrid, Link, ListMusic, LogIn, LogOut, Mail,
  MailWarning, Maximize, Maximize2, Minus, MoreVertical, MousePointer2,
  Music, NotebookPen, PanelTop, Pause, PenTool, Pencil,
  Play, Plus, Presentation, RefreshCw, Repeat, Repeat1,
  RotateCcw, RotateCw, Search, Shuffle, SkipBack, SkipForward,
  Smartphone, Sparkles, Square, SunMedium, Trash, Trash2,
  Trophy, Undo2, Upload, UploadCloud, User, UserCheck,
  Video, Volume1, Volume2, VolumeX, WifiOff, X,
  Zap,
} from 'lucide';

// Only ship the icons used by templates and dynamic media controls.
const icons = {
  AlertTriangle, Apple, ArrowDown10, ArrowLeft, ArrowRightCircle, BookOpen,
  Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronUp, Clock,
  Cloud, CloudUpload, Copy, Database, Disc, Download,
  Eraser, FileAudio, FileText, FileUp, FolderPlus, Hand,
  HardDrive, Headphones, Highlighter, KeyRound, Keyboard, Layers,
  LayoutGrid, Link, ListMusic, LogIn, LogOut, Mail,
  MailWarning, Maximize, Maximize2, Minus, MoreVertical, MousePointer2,
  Music, NotebookPen, PanelTop, Pause, PenTool, Pencil,
  Play, Plus, Presentation, RefreshCw, Repeat, Repeat1,
  RotateCcw, RotateCw, Search, Shuffle, SkipBack, SkipForward,
  Smartphone, Sparkles, Square, SunMedium, Trash, Trash2,
  Trophy, Undo2, Upload, UploadCloud, User, UserCheck,
  Video, Volume1, Volume2, VolumeX, WifiOff, X,
  Zap,
};

export function refreshLucideIcons(): void {
  if (typeof window !== 'undefined') createIcons({ icons });
}
