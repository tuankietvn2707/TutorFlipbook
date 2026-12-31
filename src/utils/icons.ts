import {
  createIcons,
  AlertTriangle, AlignCenter, AlignLeft, AlignRight, Apple, ArrowDown10, ArrowLeft, ArrowRightCircle, ArrowUpRight, BookOpen,
  Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronUp, Circle, Clock,
  Cloud, CloudUpload, Columns2, Copy, Database, Disc, Download,
  Eraser, Eye, EyeOff, FileAudio, FileText, FileUp, FolderPlus, Hand,
  HardDrive, Headphones, Highlighter, History, KeyRound, Keyboard, Layers,
  LayoutGrid, Link, List, ListChecks, ListMusic, ListOrdered, LogIn, LogOut, Mail,
  MailWarning, Maximize, Maximize2, Minimize2, Minus, MoreVertical, MousePointer2,
  Music, NotebookPen, Palette, PanelLeft, PanelTop, Pause, PenTool, Pencil,
  Play, Plus, Presentation, Redo2, RefreshCw, Repeat, Repeat1,
  RotateCcw, RotateCw, Search, Shuffle, SkipBack, SkipForward,
  Smartphone, Sparkles, Square, StickyNote, SunMedium, Table, Trash, Trash2,
  Trophy, Type, Undo2, Upload, UploadCloud, User, UserCheck,
  Video, Volume1, Volume2, VolumeX, WifiOff, X,
  Zap, Star, Library, Bookmark, BookmarkPlus, Moon, ArrowRight, ChevronDown, BookMarked, GraduationCap,
  SlidersHorizontal, Files, PanelLeftClose, PanelLeftOpen, Ellipsis, Scan, MonitorPlay,
} from 'lucide';

// Only ship the icons used by templates and dynamic media controls.
const icons = {
  AlertTriangle, AlignCenter, AlignLeft, AlignRight, Apple, ArrowDown10, ArrowLeft, ArrowRightCircle, ArrowUpRight, BookOpen,
  Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronUp, Circle, Clock,
  Cloud, CloudUpload, Columns2, Copy, Database, Disc, Download,
  Eraser, Eye, EyeOff, FileAudio, FileText, FileUp, FolderPlus, Hand,
  HardDrive, Headphones, Highlighter, History, KeyRound, Keyboard, Layers,
  LayoutGrid, Link, List, ListChecks, ListMusic, ListOrdered, LogIn, LogOut, Mail,
  MailWarning, Maximize, Maximize2, Minimize2, Minus, MoreVertical, MousePointer2,
  Music, NotebookPen, Palette, PanelLeft, PanelTop, Pause, PenTool, Pencil,
  Play, Plus, Presentation, Redo2, RefreshCw, Repeat, Repeat1,
  RotateCcw, RotateCw, Search, Shuffle, SkipBack, SkipForward,
  Smartphone, Sparkles, Square, StickyNote, SunMedium, Table, Trash, Trash2,
  Trophy, Type, Undo2, Upload, UploadCloud, User, UserCheck,
  Video, Volume1, Volume2, VolumeX, WifiOff, X,
  Zap, Star, Library, Bookmark, BookmarkPlus, Moon, ArrowRight, ChevronDown, BookMarked, GraduationCap,
  SlidersHorizontal, Files, PanelLeftClose, PanelLeftOpen, Ellipsis, Scan, MonitorPlay,
};

export function refreshLucideIcons(): void {
  if (typeof window !== 'undefined') createIcons({ icons });
}
