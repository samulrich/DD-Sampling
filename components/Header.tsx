
import React from 'react';
import { DownloadIcon } from './icons';

interface HeaderProps {
    view: 'logger' | 'admin';
    setView: (view: 'logger' | 'admin') => void;
    onOpenExportModal: () => void;
    holeId?: string;
}

const Header: React.FC<HeaderProps> = ({ view, setView, onOpenExportModal, holeId }) => {
    const title = (holeId && view === 'logger') ? `DD Drillhole Sampling - ${holeId}` : 'DD Drillhole Sampling';
    
    return (
        <header className="mb-4 flex-shrink-0">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-8 min-w-0">
                    <h1 className="text-3xl font-bold text-slate-800 tracking-tight truncate" title={title}>
                       {title}
                    </h1>
                </div>
                <div className="flex items-center gap-4">
                    {view === 'logger' && (
                         <button
                            onClick={onOpenExportModal}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400"
                        >
                            <DownloadIcon /> Export Data
                        </button>
                    )}
                    <div className="flex rounded-md shadow-sm bg-white p-1 border">
                        <button
                            onClick={() => setView('logger')}
                            className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-colors ${view === 'logger' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                        >
                            Logger
                        </button>
                        <button
                            onClick={() => setView('admin')}
                            className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-colors ${view === 'admin' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                        >
                            Admin
                        </button>
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Header;
