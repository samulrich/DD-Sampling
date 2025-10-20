
import React, { useState, useMemo, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { Sample, SampleType, NOT_SAMPLED_REASONS } from '../types';
import { TrashIcon } from './icons';

interface SampleEntryTableProps {
  samples: Sample[];
  onAddSample: (from: number, to: number) => void;
  onUpdateSample: (uuid: string, updates: Partial<Sample>) => void;
  onDeleteLastSample: () => void;
  onUpdateInterval: (uuid: string, newTo: number) => void;
  firstSampleId: string;
  holeDepth: number;
  startDepth: number;
  isAddingNewSample: boolean;
}

const columns = [
  { label: 'Sample ID', minWidth: 80 },
  { label: 'From (m)', minWidth: 60 },
  { label: 'To (m)', minWidth: 60 },
  { label: 'Length (m)', minWidth: 60 },
  { label: 'Category', minWidth: 80 },
  { label: 'Assay', minWidth: 60 },
  { label: 'PSample ID', minWidth: 80 },
  { label: 'Std/Blk ID', minWidth: 80 },
  { label: 'Sample Type', minWidth: 80 },
  { label: 'Sample Method', minWidth: 80 },
  { label: 'Sample Comments', minWidth: 120 },
];

const SampleEntryTable: React.FC<SampleEntryTableProps> = ({ samples, onAddSample, onUpdateSample, onDeleteLastSample, onUpdateInterval, firstSampleId, holeDepth, startDepth, isAddingNewSample }) => {
  const sortedSamples = useMemo(() => [...samples].sort((a, b) => a.from - b.from), [samples]);
  const lastSample = useMemo(() => sortedSamples.length > 0 ? sortedSamples[sortedSamples.length - 1] : null, [sortedSamples]);

  const [toInput, setToInput] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, sample: Sample } | null>(null);
  const toInputRef = useRef<HTMLInputElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  
  const [editingCell, setEditingCell] = useState<{ uuid: string } | null>(null);
  const [editToValue, setEditToValue] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  const [columnWidths, setColumnWidths] = useState([120, 112, 112, 112, 120, 80, 100, 120, 120, 120, 200]);

  useEffect(() => {
    if (toInputRef.current) {
      toInputRef.current.focus();
    }
  }, [samples.length]);
  
  // Auto-scroll the table to the bottom when new samples are added
  useEffect(() => {
    if (isAddingNewSample && tableContainerRef.current) {
      const { scrollHeight } = tableContainerRef.current;
      tableContainerRef.current.scrollTo({ top: scrollHeight, behavior: 'smooth' });
    }
  }, [isAddingNewSample, samples.length]);

  useEffect(() => {
    if (editingCell && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingCell]);

  const nextFrom = useMemo(() => lastSample ? lastSample.to : startDepth, [lastSample, startDepth]);

  const handleAddSample = () => {
    const from = nextFrom;
    const to = parseFloat(toInput);

    if (isNaN(to) || to <= from) {
      return;
    }
    if (holeDepth > 0 && to > holeDepth) {
      return;
    }
    onAddSample(from, to);
    setToInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSample();
    }
  };

  const handleOpenContextMenu = (e: React.MouseEvent, sample: Sample) => {
    e.preventDefault();
    setContextMenu({ x: e.pageX, y: e.pageY, sample });
  };
  
  const handleCloseContextMenu = () => setContextMenu(null);

  useEffect(() => {
    if (contextMenu) {
      window.addEventListener('click', handleCloseContextMenu);
    }
    return () => window.removeEventListener('click', handleCloseContextMenu);
  }, [contextMenu]);

  const handleSaveToValue = () => {
    if (!editingCell) return;
    const newTo = parseFloat(editToValue);
    if (!isNaN(newTo)) {
      onUpdateInterval(editingCell.uuid, newTo);
    }
    setEditingCell(null);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSaveToValue();
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };
  
  const handleMouseDown = useCallback((columnIndex: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;

    const leftColumnIndex = columnIndex;
    const rightColumnIndex = columnIndex + 1;

    const leftColumn = columns[leftColumnIndex];
    const rightColumn = columns[rightColumnIndex];

    const startLeftWidth = columnWidths[leftColumnIndex];
    const startRightWidth = columnWidths[rightColumnIndex];

    const handleMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const combinedWidth = startLeftWidth + startRightWidth;

        let newLeftWidth = startLeftWidth + deltaX;
        let newRightWidth = startRightWidth - deltaX;

        // Enforce minimum widths
        if (newLeftWidth < leftColumn.minWidth) {
            newLeftWidth = leftColumn.minWidth;
            newRightWidth = combinedWidth - newLeftWidth;
        }

        if (newRightWidth < rightColumn.minWidth) {
            newRightWidth = rightColumn.minWidth;
            newLeftWidth = combinedWidth - newRightWidth;
        }

        setColumnWidths(prev => {
            const newWidths = [...prev];
            newWidths[leftColumnIndex] = newLeftWidth;
            newWidths[rightColumnIndex] = newRightWidth;
            return newWidths;
        });
    };

    const handleMouseUp = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    };
    
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [columnWidths]);

  const typeBadgeClasses: { [key in SampleType]: string } = {
    [SampleType.Primary]: 'bg-sky-100 text-sky-800',
    [SampleType.Duplicate]: 'bg-green-100 text-green-800',
    [SampleType.Standard]: 'bg-yellow-100 text-yellow-800',
    [SampleType.Blank]: 'bg-slate-100 text-slate-800',
    [SampleType.NotSampled]: 'bg-gray-200 text-gray-800',
    [SampleType.Sampled]: 'bg-orange-100 text-orange-800',
  };

  const isEntryDisabled = !firstSampleId.trim() || holeDepth <= 0;

  return (
    <div className="bg-white p-4 rounded-lg shadow-md h-full flex flex-col">
      <h2 className="text-lg font-bold text-slate-700 mb-4">Sample Entry</h2>
      <div ref={tableContainerRef} className="flex-grow overflow-y-auto">
        <table className="w-full text-sm text-left text-slate-500 table-fixed">
          <colgroup>
            {columnWidths.map((width, i) => (
              <col key={i} style={{ width: `${width}px` }} />
            ))}
          </colgroup>
          <thead className="text-xs text-slate-700 uppercase bg-slate-100 sticky top-0 z-10">
            <tr>
              {columns.map((col, i) => (
                <th key={col.label} scope="col" className="px-3 py-3 relative select-none">
                  {col.label}
                  {i < columns.length - 1 && (
                    <div
                      onMouseDown={handleMouseDown(i)}
                      className="absolute top-0 right-0 h-full w-2 cursor-col-resize group"
                    >
                      <div className="w-px h-full bg-slate-200 group-hover:bg-sky-400 mx-auto transition-colors duration-200"></div>
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedSamples.map((sample) => (
              <tr
                key={sample.uuid}
                onContextMenu={(e) => handleOpenContextMenu(e, sample)}
                className="border-b hover:bg-slate-100 cursor-context-menu transition-colors bg-white"
              >
                <th scope="row" className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap truncate">
                  {sample.id || '-'}
                </th>
                <td className="px-3 py-2">{sample.from.toFixed(2)}</td>
                <td className="px-3 py-2">
                  {editingCell?.uuid === sample.uuid ? (
                    <input
                      ref={editInputRef}
                      type="number"
                      value={editToValue}
                      onChange={(e) => setEditToValue(e.target.value)}
                      onBlur={handleSaveToValue}
                      onKeyDown={handleEditKeyDown}
                      className="w-full bg-white border border-sky-500 px-2 py-1 rounded-md text-sm shadow-sm ring-2 ring-sky-300"
                    />
                  ) : (
                    <div
                      onClick={() => {
                        if (sample.from === sample.to) return; // Don't edit zero-length samples
                        setEditingCell({ uuid: sample.uuid });
                        setEditToValue(sample.to.toFixed(2));
                      }}
                      className={`w-full h-full px-2 py-1 rounded-md -mx-2 -my-1 ${sample.from !== sample.to ? 'cursor-pointer hover:bg-sky-100' : ''}`}
                    >
                      {sample.to.toFixed(2)}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2">{(sample.to - sample.from).toFixed(2)}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${typeBadgeClasses[sample.type]}`}>
                    {sample.type}
                  </span>
                </td>
                <td className="px-3 py-2 truncate">{sample.assayType || 'Au'}</td>
                <td className="px-3 py-2 truncate">
                  {sample.type === SampleType.Duplicate ? sample.pSampleId || 'N/A' : '-'}
                </td>
                <td className="px-3 py-2 truncate">
                  {(sample.type === SampleType.Standard || sample.type === SampleType.Blank) ? sample.materialName || 'Unassigned' : '-'}
                </td>
                <td className="px-3 py-2 truncate">
                  {(sample.type === SampleType.Primary || sample.type === SampleType.Duplicate) ? sample.sampleType : '-'}
                </td>
                <td className="px-3 py-2 truncate">
                  {(sample.type === SampleType.Primary || sample.type === SampleType.Duplicate) ? sample.sampleMethod : '-'}
                </td>
                <td className="px-3 py-2 truncate">{sample.comment || '-'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {isEntryDisabled ? (
                 <tr>
                    <td colSpan={11} className="text-center p-4 text-sm text-slate-500 bg-slate-50">
                        Please complete Hole ID, Depth, and First Sample ID in "Drillhole Data" to begin logging.
                    </td>
                </tr>
            ) : (
                <tr className="bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-400 italic">Next Sample...</td>
                    <td className="px-3 py-2">
                        <input
                            type="text"
                            value={nextFrom.toFixed(2)}
                            disabled
                            className="w-full bg-slate-200 text-slate-600 px-2 py-1 rounded-md text-sm"
                        />
                    </td>
                    <td className="px-3 py-2">
                        <input
                            ref={toInputRef}
                            type="number"
                            placeholder="Enter 'To'"
                            value={toInput}
                            onChange={(e) => setToInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onBlur={handleAddSample}
                            className="w-full bg-white border border-slate-300 px-2 py-1 rounded-md text-sm shadow-sm focus:ring-sky-500 focus:border-sky-500"
                        />
                    </td>
                    <td colSpan={8}></td>
                </tr>
            )}
          </tfoot>
        </table>
      </div>
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          sample={contextMenu.sample}
          isLastSample={lastSample?.uuid === contextMenu.sample.uuid}
          onClose={handleCloseContextMenu}
          onUpdateSample={onUpdateSample}
          onDeleteLastSample={onDeleteLastSample}
        />
      )}
    </div>
  );
};

// --- Context Menu Component ---
interface ContextMenuProps {
  x: number; y: number;
  sample: Sample;
  isLastSample: boolean;
  onClose: () => void;
  onUpdateSample: (uuid: string, updates: Partial<Sample>) => void;
  onDeleteLastSample: () => void;
}

const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, sample, isLastSample, onClose, onUpdateSample, onDeleteLastSample }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    position: 'fixed', top: `${y}px`, left: `${x}px`, opacity: 0,
  });

  useLayoutEffect(() => {
    if (menuRef.current) {
      const { innerWidth, innerHeight } = window;
      const rect = menuRef.current.getBoundingClientRect();
      let finalX = x; if (x + rect.width > innerWidth) finalX = x - rect.width;
      let finalY = y; if (y + rect.height > innerHeight) finalY = y - rect.height;
      setStyle({ position: 'fixed', top: `${finalY}px`, left: `${finalX}px`, opacity: 1, transition: 'opacity 0.1s ease-in-out' });
    }
  }, [x, y]);

  const handleMarkNotSampled = (reason: string) => {
    onUpdateSample(sample.uuid, { type: SampleType.NotSampled, comment: reason });
    onClose();
  };

  const handleMarkPrimary = () => {
    onUpdateSample(sample.uuid, { type: SampleType.Primary, comment: '' });
    onClose();
  };
  
  const handleDelete = () => {
    onDeleteLastSample();
    onClose();
  }

  const menuItemClass = "flex items-center gap-3 w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 rounded-md disabled:opacity-50 disabled:bg-transparent disabled:cursor-not-allowed";
  const iconClass = "w-4 h-4 text-slate-500";
  
  return (
    <div ref={menuRef} style={style} className="z-50 bg-white rounded-lg shadow-lg border border-slate-200 p-1.5 min-w-[220px]" onClick={e => e.stopPropagation()}>
        <p className="px-3 py-1 text-xs font-bold text-slate-500 truncate">{sample.id || `Interval ${sample.from}-${sample.to}`}</p>
        <hr className="my-1 border-slate-100"/>
        {sample.type !== SampleType.Primary && (
            <button onClick={handleMarkPrimary} className={menuItemClass}>Change to Primary</button>
        )}
        {sample.type === SampleType.Primary && (
             <div className="relative group">
                <button className={menuItemClass}>Mark as Not Sampled</button>
                <div className="absolute left-full top-0 ml-1 invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all bg-white rounded-lg shadow-lg border border-slate-200 p-1.5 min-w-[180px]">
                    {NOT_SAMPLED_REASONS.map(reason => (
                        <button key={reason} onClick={() => handleMarkNotSampled(reason)} className={menuItemClass}>{reason}</button>
                    ))}
                </div>
             </div>
        )}
        <hr className="my-1 border-slate-100"/>
        <button onClick={handleDelete} disabled={!isLastSample} className={`${menuItemClass} text-red-600 hover:bg-red-50`}>
            <TrashIcon className="w-4 h-4 text-red-500"/> Delete Last Sample
        </button>
        {!isLastSample && <p className="px-3 py-1 text-xs text-slate-400">Only the last sample can be deleted.</p>}
    </div>
  );
}

export default SampleEntryTable;
