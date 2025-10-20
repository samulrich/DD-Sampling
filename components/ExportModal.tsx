
import React from 'react';
import { DrillHole } from '../types';
import Modal from './Modal';

interface ExportModalProps {
    isOpen: boolean;
    onClose: () => void;
    drillHole: DrillHole | undefined;
    onExport: () => void;
}

const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, drillHole, onExport }) => {
    
    if (!drillHole) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Export Drillhole Data">
            <div className="space-y-4">
                <p className="text-sm text-slate-600">
                    You are about to export a CSV for hole <strong className="text-slate-800">{drillHole.holeId || 'Untitled Hole'}</strong>.
                </p>
                <p className="text-sm text-slate-500">
                    The file will be named using the convention: <br/>
                    <code className="text-xs bg-slate-100 p-1 rounded">HoleID_From_To_Samples_Export.csv</code>
                </p>
                
                <div className="flex justify-end gap-2 pt-4 border-t">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200">Cancel</button>
                    <button 
                        onClick={onExport}
                        className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-md hover:bg-sky-700"
                    >
                        Export
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ExportModal;
