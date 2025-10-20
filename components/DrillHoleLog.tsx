
import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { Sample, SampleType, NOT_SAMPLED_REASONS, Standard, Blank } from '../types';
import { CopyIcon, BeakerIcon, ScissorsIcon, ZoomInIcon, ZoomOutIcon, BlankIcon, TrashIcon, GridIcon, MergeIcon, NoSymbolIcon, ChevronRightIcon, CheckCircleIcon } from './icons';

interface DrillHoleLogProps {
  samples: Sample[];
  holeDepth: number;
  selectedSampleUuids: string[];
  onToggleSelection: (uuid: string) => void;
  onAddDuplicate: (sample: Sample) => void;
  onDelete: (sample: Sample) => void;
  onToggleMultiElement: (sample: Sample) => void;
  onClearSamples: () => void;
  onMarkNotSampled: (sample: Sample, reason: string) => void;
  onMarkAlreadySampled: (sample: Sample) => void;
  standards: Standard[];
  blanks: Blank[];
  onInsertQCSample: (targetSample: Sample, qcType: SampleType.Standard | SampleType.Blank, material: Standard | Blank) => void;
  onAssignMaterial: (sample: Sample, material: Standard | Blank) => void;
  isAddingNewSample: boolean;
}

const getSampleColor = (sample: Sample) => {
    if ((sample.type === SampleType.Standard || sample.type === SampleType.Blank) && !sample.materialUuid) {
        return 'bg-red-500 border-red-700 animate-pulse';
    }
    if (sample.type === SampleType.Primary && sample.assayType === 'ME') return 'bg-purple-500 border-purple-700';
    if (sample.type === SampleType.Duplicate && sample.assayType === 'ME') return 'bg-purple-400 border-purple-600';
    switch (sample.type) {
      case SampleType.Primary: return 'bg-sky-500 border-sky-700';
      case SampleType.Duplicate: return 'bg-green-500 border-green-700';
      case SampleType.Standard: return 'bg-yellow-400 border-yellow-600';
      case SampleType.Blank: return 'bg-slate-400 border-slate-600';
      case SampleType.NotSampled: return 'bg-slate-300 border-slate-500';
      case SampleType.Sampled: return 'bg-orange-300 border-orange-500';
      default: return 'bg-slate-500 border-slate-700';
    }
};
  
interface SampleLogProps extends DrillHoleLogProps {
  zoom: number;
}


const DrillHoleLog: React.FC<DrillHoleLogProps> = (props) => {
  const { onClearSamples, samples } = props;
  const [zoom, setZoom] = useState(1);

  return (
    <div className="bg-white p-4 rounded-lg shadow-md flex flex-col h-full">
      <div style={{ width: '8cm' }}>
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-700">Graphical Log</h2>
              <button
                onClick={onClearSamples}
                disabled={(samples || []).length === 0}
                className="p-1.5 rounded-full text-slate-500 hover:bg-red-100 hover:text-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                title="Clear all samples from this hole"
              >
                <TrashIcon className="w-5 h-5" />
              </button>
          </div>
          <div className="flex items-center gap-2">
              <button onClick={() => setZoom(z => Math.max(0.1, z / 1.5))} className="p-1.5 rounded-md hover:bg-slate-200 transition-colors"><ZoomOutIcon className="w-5 h-5 text-slate-600" /></button>
              <span className="text-sm font-medium text-slate-500 w-12 text-center">{Math.round(zoom*100)}%</span>
              <button onClick={() => setZoom(z => Math.min(20, z * 1.5))} className="p-1.5 rounded-md hover:bg-slate-200 transition-colors"><ZoomInIcon className="w-5 h-5 text-slate-600" /></button>
          </div>
        </div>
      </div>
      
      <SampleLog 
        {...props}
        zoom={zoom} 
      />
    </div>
  );
};


const SampleLog: React.FC<SampleLogProps> = (props) => {
  const { 
    samples, 
    holeDepth, 
    selectedSampleUuids, 
    onToggleSelection,
    onAddDuplicate,
    onDelete,
    onToggleMultiElement,
    onMarkNotSampled,
    onMarkAlreadySampled,
    zoom,
    standards,
    blanks,
    onInsertQCSample,
    onAssignMaterial,
    isAddingNewSample,
  } = props;
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, sample: Sample } | null>(null);
  const baseScale = holeDepth > 35 ? holeDepth / 35 : 1;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState(0);

  useLayoutEffect(() => {
    const updateHeight = () => {
        if (scrollContainerRef.current) {
            setContainerHeight(scrollContainerRef.current.clientHeight);
        }
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    if (contextMenu) {
      window.addEventListener('click', handleClickOutside);
    }
    return () => window.removeEventListener('click', handleClickOutside);
  }, [contextMenu]);
  
  // Auto-scroll to the latest sample when a new one is added
  useEffect(() => {
    if (isAddingNewSample && samples.length > 0 && scrollContainerRef.current && holeDepth > 0) {
        // Find the sample with the maximum 'to' value, which is the last one entered.
        const lastSample = samples.reduce((prev, current) => (prev.to > current.to) ? prev : current);

        const scrollContainer = scrollContainerRef.current;
        // Calculate the position of the bottom of the last sample as a fraction of the total depth
        const fractionalPosition = lastSample.to / holeDepth;
        // Convert the fractional position to a pixel value within the scrollable content
        const targetScrollTop = fractionalPosition * scrollContainer.scrollHeight;
        
        // Center the target position in the viewport
        const centeredScrollTop = targetScrollTop - (scrollContainer.clientHeight / 2);

        scrollContainer.scrollTo({
            top: centeredScrollTop,
            behavior: 'smooth'
        });
    }
  }, [isAddingNewSample, samples.length, holeDepth]);


  const handleOpenContextMenu = (e: React.MouseEvent, sample: Sample) => {
    e.preventDefault();
    setContextMenu({ x: e.pageX, y: e.pageY, sample });
  };

  const handleSampleClick = (e: React.MouseEvent, sample: Sample) => {
    onToggleSelection(sample.uuid);
  };

  const intervals = useMemo(() => {
    const groups = new Map<string, Sample[]>();
    samples.forEach(sample => {
      const key = (sample.type === SampleType.NotSampled || sample.type === SampleType.Sampled) ? sample.uuid : `${sample.from}-${sample.to}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(sample);
    });
    return Array.from(groups.values());
  }, [samples]);

  const rulerStep = zoom > 5 ? 1 : zoom > 2 ? 5 : 10;
  const rulerMarkers = holeDepth > 0 ? Array.from({ length: Math.floor(holeDepth / rulerStep) + 1 }, (_, i) => i * rulerStep) : [];

  const SampleBadge = ({ sample }: { sample: Sample }) => {
    const { type, materialName, materialUuid } = sample;
    const text = materialUuid ? materialName : type === SampleType.Standard ? 'SELECT STD' : 'SELECT BLK';
    const colors = type === SampleType.Standard ? 'bg-yellow-200 text-yellow-800 border-yellow-400' : 'bg-slate-200 text-slate-800 border-slate-400';
    return (
      <div className={`absolute left-2 -top-2.5 z-20 px-2 py-0.5 text-xs font-bold rounded-full border ${colors}`}>
        {text}
      </div>
    );
  };
  
  return (
    <div className="flex-grow relative">
      <div className="absolute inset-0 rounded-md overflow-hidden" style={{ width: '8cm' }}>
        <div ref={scrollContainerRef} className="absolute inset-0 overflow-y-auto">
            <div className="relative bg-slate-100 w-full" style={{ height: `${zoom * baseScale * 100}%`}}>
                <div className="absolute top-0 left-0 h-full w-10 text-xs text-slate-500">
                    {rulerMarkers.map(depth => (
                        <div key={depth} className="absolute text-right w-full pr-2" style={{ top: `${(depth / holeDepth) * 100}%` }}>
                           <span className="block border-t border-slate-300 w-full pt-0.5">{depth}m</span>
                        </div>
                    ))}
                </div>
                <div className="relative h-full ml-10 bg-slate-200">
                {holeDepth > 0 && intervals.map((intervalSamples) => {
                    const firstSample = intervalSamples[0];
                    const { from, to } = firstSample;
                    const height = ((to - from) / holeDepth) * 100;
                    const top = (from / holeDepth) * 100;

                    const getTitle = (sample: Sample) => `ID: ${sample.id || 'N/A'} | ${sample.from}m${sample.from === sample.to ? '' : ` - ${sample.to}m`} | ${sample.type}${!sample.materialUuid && (sample.type === SampleType.Standard || sample.type === SampleType.Blank) ? ' (Unassigned)' : (sample.materialName ? ` (${sample.materialName})` : '')}${sample.comment ? ` - ${sample.comment}` : ''}`;

                    if (from === to) { // Zero-length samples (standards, blanks)
                        const sample = firstSample;
                        return (
                             <div key={sample.uuid} className="absolute w-full cursor-pointer z-10" style={{ top: `${top}%`, height: `1px` }} 
                                title={getTitle(sample)} onClick={(e) => handleSampleClick(e, sample)} onContextMenu={(e) => handleOpenContextMenu(e, sample)}>
                                <div className={`relative h-0.5 w-full ${getSampleColor(sample)} ${selectedSampleUuids.includes(sample.uuid) ? 'ring-2 ring-orange-500' : ''}`}>
                                    {(sample.type === SampleType.Standard || sample.type === SampleType.Blank) && <SampleBadge sample={sample}/>}
                                </div>
                            </div>
                        );
                    }
                    
                    if (firstSample.type === SampleType.NotSampled || firstSample.type === SampleType.Sampled) {
                       return (
                           <div key={firstSample.uuid} className="absolute w-full" style={{ top: `${top}%`, height: `${height}%` }} onClick={(e) => handleSampleClick(e, firstSample)} onContextMenu={(e) => handleOpenContextMenu(e, firstSample)}>
                               <div className={`h-full border-b cursor-pointer ${getSampleColor(firstSample)}`} style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.2) 0, rgba(255,255,255,0.2) 5px, transparent 5px, transparent 10px)' }}
                                    title={getTitle(firstSample)}>
                                   <SampleBlock sample={firstSample} selectedSampleUuids={selectedSampleUuids} holeDepth={holeDepth} zoom={zoom} containerHeight={containerHeight} />
                               </div>
                           </div>
                       )
                    }

                    const primaryFirst = [...intervalSamples].sort((a, b) => a.type === SampleType.Primary ? -1 : b.type === SampleType.Primary ? 1 : 0);
                    const width = `${100 / primaryFirst.length}%`;

                    return (
                        <div key={`${from}-${to}`} className="absolute w-full flex" style={{ top: `${top}%`, height: `${height}%` }}>
                            {primaryFirst.map(sample => (
                                <div key={sample.uuid} className={`h-full border-b cursor-pointer ${getSampleColor(sample)}`} style={{width}} title={getTitle(sample)} onClick={(e) => handleSampleClick(e, sample)} onContextMenu={(e) => handleOpenContextMenu(e, sample)}>
                                    <SampleBlock sample={sample} selectedSampleUuids={selectedSampleUuids} holeDepth={holeDepth} zoom={zoom} containerHeight={containerHeight} />
                                </div>
                            ))}
                        </div>
                    );
                })}
                </div>
            </div>
        </div>
      </div>
       {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          sample={contextMenu.sample}
          onClose={() => setContextMenu(null)}
          actions={{ onAddDuplicate, onDelete, onToggleMultiElement, onMarkNotSampled, onMarkAlreadySampled, onInsertQCSample, onAssignMaterial }}
          standards={standards}
          blanks={blanks}
        />
      )}
    </div>
  );
};

const SampleBlock = ({ sample, selectedSampleUuids, holeDepth, zoom, containerHeight }) => {
    const isSelected = selectedSampleUuids.includes(sample.uuid);
    const baseScale = holeDepth > 35 ? holeDepth / 35 : 1;
    const samplePixelHeight = containerHeight > 0 && holeDepth > 0
        ? ((sample.to - sample.from) / holeDepth) * (containerHeight * zoom * baseScale)
        : 0;
    const canShowText = samplePixelHeight > 18;

    const textColor = sample.type === SampleType.NotSampled || sample.type === SampleType.Sampled ? 'text-slate-700' : 'text-white';
    const textContent = sample.type === SampleType.NotSampled ? 'Not Sampled' : sample.type === SampleType.Sampled ? 'Already Sampled' : sample.id;

    return (
        <div className={`relative w-full h-full transition-all duration-150 ease-in-out ${isSelected ? 'ring-2 ring-orange-500 ring-offset-1 z-10' : ''}`}>
            <div className={`flex items-center justify-center h-full ${textColor} text-xs sm:text-sm font-bold opacity-75 leading-tight p-1 text-center`}>
                {canShowText ? textContent : ''}
            </div>
        </div>
    );
};

const ContextMenu = ({ x, y, sample, onClose, actions, standards, blanks }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    position: 'fixed',
    top: `${y}px`,
    left: `${x}px`,
    opacity: 0, // Start hidden to prevent flicker
  });
  const [flyoutPosition, setFlyoutPosition] = useState({ h: 'right', v: 'top' });

  useLayoutEffect(() => {
    if (menuRef.current) {
      const { innerWidth, innerHeight } = window;
      const rect = menuRef.current.getBoundingClientRect();
      
      let finalX = x;
      if (x + rect.width > innerWidth) {
        finalX = x - rect.width;
      }
      
      let finalY = y;
      if (y + rect.height > innerHeight) {
        finalY = y - rect.height;
      }

      // Check where flyouts should go
      const flyoutWidth = 180; // Estimated width
      const newFlyoutH = (finalX + rect.width + flyoutWidth > innerWidth) ? 'left' : 'right';
      const newFlyoutV = (finalY + rect.height > innerHeight) ? 'bottom' : 'top'; // A simple check, might need refinement
      setFlyoutPosition({ h: newFlyoutH, v: newFlyoutV });

      setStyle({
        position: 'fixed',
        top: `${finalY}px`,
        left: `${finalX}px`,
        opacity: 1,
        transition: 'opacity 0.1s ease-in-out',
      });
    }
  }, [x, y]);
  
  const isAuAssay = sample.assayType === 'Au' || !sample.assayType;
  const isQCSample = sample.type === SampleType.Standard || sample.type === SampleType.Blank;
  
  const menuItemClass = "flex items-center justify-between gap-3 w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 rounded-md disabled:opacity-50 disabled:bg-transparent disabled:cursor-not-allowed";
  const iconClass = "w-4 h-4 text-slate-500";
  
  const flyoutContainerClass = `absolute ${flyoutPosition.v === 'top' ? 'top-0' : 'bottom-0'} ${flyoutPosition.h === 'right' ? 'left-full ml-1' : 'right-full mr-1'} invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all bg-white rounded-lg shadow-lg border border-slate-200 p-1.5 min-w-[180px] max-h-60 overflow-y-auto`;

  let qcIcon: React.ReactNode;
  let qcText: string = '';

  if (isQCSample) {
    if (sample.type === SampleType.Standard) {
        qcIcon = <BeakerIcon className={iconClass} />;
        qcText = sample.materialUuid ? 'Edit Standard' : 'Assign Standard';
    } else { // Blank
        qcIcon = <BlankIcon className={iconClass} />;
        qcText = sample.materialUuid ? 'Edit Blank' : 'Assign Blank';
    }
  }

  return (
    <div ref={menuRef} style={style} className="z-50 bg-white rounded-lg shadow-lg border border-slate-200 p-1.5 min-w-[220px]" onClick={onClose}>
        <p className="px-3 py-1 text-xs font-bold text-slate-500 truncate">{sample.id || `Interval ${sample.from}-${sample.to}`}</p>
        <hr className="my-1 border-slate-100"/>
        
        {isQCSample && (
            <div className="relative group">
                <button className={menuItemClass} onClick={e => e.preventDefault()}>
                    <span className="flex items-center gap-3">{qcIcon} {qcText}</span>
                    <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                </button>
                <div className={flyoutContainerClass}>
                    {(sample.type === SampleType.Standard ? standards : blanks).map((material: Standard | Blank) => (
                        <button key={material.uuid} onClick={() => actions.onAssignMaterial(sample, material)} className={menuItemClass}>{material.name}</button>
                    ))}
                </div>
            </div>
        )}

        {sample.type === SampleType.Primary && (
            <>
              <button onClick={() => actions.onAddDuplicate(sample)} className={menuItemClass}><span className="flex items-center gap-3"><CopyIcon className={iconClass}/> Add Duplicate</span></button>
              
               <div className="relative group">
                <button className={menuItemClass} onClick={e => e.preventDefault()}>
                    <span className="flex items-center gap-3"><BeakerIcon className={iconClass}/> Insert Standard</span>
                    <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                </button>
                <div className={flyoutContainerClass}>
                    {standards.map(std => (
                        <button key={std.uuid} onClick={() => actions.onInsertQCSample(sample, SampleType.Standard, std)} className={menuItemClass}>{std.name}</button>
                    ))}
                </div>
              </div>

               <div className="relative group">
                <button className={menuItemClass} onClick={e => e.preventDefault()}>
                    <span className="flex items-center gap-3"><BlankIcon className={iconClass}/> Insert Blank</span>
                    <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                </button>
                <div className={flyoutContainerClass}>
                    {blanks.map(blank => (
                        <button key={blank.uuid} onClick={() => actions.onInsertQCSample(sample, SampleType.Blank, blank)} className={menuItemClass}>{blank.name}</button>
                    ))}
                </div>
              </div>

              <button onClick={() => actions.onToggleMultiElement(sample)} className={menuItemClass}><span className="flex items-center gap-3"><GridIcon className={iconClass}/> Set Assay to {isAuAssay ? 'ME' : 'Au'}</span></button>

              <div className="relative group">
                <button className={menuItemClass} onClick={e => e.preventDefault()}>
                    <span className="flex items-center gap-3"><NoSymbolIcon className={iconClass}/> Mark as Not Sampled</span>
                    <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                </button>
                <div className={flyoutContainerClass}>
                    {NOT_SAMPLED_REASONS.map(reason => (
                        <button key={reason} onClick={() => actions.onMarkNotSampled(sample, reason)} className={menuItemClass}>{reason}</button>
                    ))}
                </div>
             </div>
             <button onClick={() => actions.onMarkAlreadySampled(sample)} className={menuItemClass}>
                <span className="flex items-center gap-3"><CheckCircleIcon className={iconClass}/> Already Sampled</span>
             </button>
            </>
        )}
         {(sample.type !== SampleType.Primary) && (
             <button onClick={() => actions.onDelete(sample)} className={`${menuItemClass} text-red-600 hover:bg-red-50`}><span className="flex items-center gap-3"><TrashIcon className="w-4 h-4 text-red-500"/> Delete {sample.type}</span></button>
         )}
    </div>
  );
};

export default DrillHoleLog;
