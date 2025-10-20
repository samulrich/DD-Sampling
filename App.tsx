
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Sample, SampleType, DrillHole, Standard, Blank, Project, Sampler } from './types';
import HoleInfoForm from './components/HoleInfoForm';
import DrillHoleLog from './components/DrillHoleLog';
import SampleEntryTable from './components/SampleTable';
import Header from './components/Header';
import AdminPanel from './components/AdminPanel';
import ExportModal from './components/ExportModal';
import AlertModal from './components/AlertModal';

const incrementAlphanumeric = (id: string): string => {
  if (!id) return '1';
  const match = id.match(/^(.*?)(\d+)$/);
  if (!match) return id + '1';
  const prefix = match[1];
  const numberPart = match[2];
  const nextNumber = parseInt(numberPart, 10) + 1;
  return prefix + String(nextNumber).padStart(numberPart.length, '0');
};

const createNewHole = (id: string, uuid?: string): DrillHole => {
    return {
        uuid: uuid || crypto.randomUUID(),
        holeId: id,
        firstSampleId: '',
        samples: [],
        sampledDate: new Date().toISOString().split('T')[0],
    };
};

const getHoleValidationErrors = (hole: DrillHole): string[] => {
    const errors: string[] = [];
    if (!hole.projectUuid) errors.push('Project');
    if (!hole.holeId.trim()) errors.push('Hole ID');
    if (!hole.samplerUuid) errors.push('Sampled By');
    if (!hole.sampledDate) errors.push('Sampled Date');
    if (typeof hole.startDepth !== 'number' || hole.startDepth < 0) errors.push('Sampling Start Depth');
    if (typeof hole.holeDepth !== 'number' || hole.holeDepth <= (hole.startDepth ?? 0)) errors.push('Total Depth');
    if (!hole.firstSampleId.trim()) errors.push('First Sample ID');
    return errors;
};

function App() {
  const [view, setView] = useState<'logger' | 'admin'>('logger');

  // Admin state
  const [standards, setStandards] = useState<Standard[]>([{uuid: crypto.randomUUID(), name: 'OREAS-25c'}, {uuid: crypto.randomUUID(), name: 'G910-1'}]);
  const [blanks, setBlanks] = useState<Blank[]>([{uuid: crypto.randomUUID(), name: 'Silica Blank'}, {uuid: crypto.randomUUID(), name: 'Blank'}]);
  const [projects, setProjects] = useState<Project[]>([
    { uuid: crypto.randomUUID(), code: 'REB', description: 'Rebecca' },
    { uuid: crypto.randomUUID(), code: 'ROE', description: 'Roe' },
    { uuid: crypto.randomUUID(), code: 'MMG', description: 'Mt Magnet' },
  ]);
  const [samplers, setSamplers] = useState<Sampler[]>([{uuid: crypto.randomUUID(), name: 'Sam Ulrich'}]);
  
  // Logger state - simplified to a single drillhole
  const [drillHole, setDrillHole] = useState<DrillHole>(createNewHole('', 'default-hole'));
  
  const [selectedSampleUuids, setSelectedSampleUuids] = useState<string[]>([]);
  const [isAddingNewSample, setIsAddingNewSample] = useState(false);

  // Modal State
  const [isExportModalOpen, setExportModalOpen] = useState(false);
  const [alertModalInfo, setAlertModalInfo] = useState<{ isOpen: boolean; title: string; message: string; }>({ isOpen: false, title: '', message: '' });

  const isHoleInfoComplete = useMemo(() => {
    if (!drillHole) return false;
    return getHoleValidationErrors(drillHole).length === 0;
  }, [drillHole]);

  const renumberSamples = useCallback((sampleArray: (Omit<Sample, 'id' | 'uuid'> & { id?: string; uuid?: string })[], firstSampleId: string, holeId: string): Sample[] => {
    let currentSampleId = firstSampleId;
    const hasSamplesThatNeedId = sampleArray.some(s => [SampleType.Primary, SampleType.Standard, SampleType.Blank].includes(s.type));

    if (!firstSampleId && hasSamplesThatNeedId) {
        return sampleArray.map(s => ({ ...s, id: s.id || '', uuid: s.uuid || crypto.randomUUID() }));
    }

    const sorted = [...sampleArray].sort((a,b) => a.from - b.from || a.to - b.to);
    
    // First pass: assign sequential IDs to consuming types
    const numberedSamples: Sample[] = sorted.map(s => {
       const isNumberedAndConsumesId = [SampleType.Primary, SampleType.Standard, SampleType.Blank].includes(s.type);
       const newSample: Omit<Sample, 'id'> = { ...s, uuid: s.uuid || crypto.randomUUID() };
       
       let newId = '';
       if (s.type === SampleType.NotSampled) {
           newId = `NS_${holeId}_${s.from}_${s.to}`;
       } else if (s.type === SampleType.Sampled) {
           newId = `S_${holeId}_${s.from}_${s.to}`;
       } else if (isNumberedAndConsumesId) {
         newId = currentSampleId;
         currentSampleId = incrementAlphanumeric(currentSampleId);
       }
       // Duplicates are left with an empty ID for now and do not consume a number.
       return { ...newSample, id: newId };
    });

    // Second pass: handle duplicates
    const primarySampleMap = new Map<string, string>();
    numberedSamples.forEach(sample => {
        if (sample.type === SampleType.Primary) {
            const key = `${sample.from}-${sample.to}`;
            primarySampleMap.set(key, sample.id);
        }
    });

    return numberedSamples.map(sample => {
        if (sample.type === SampleType.Duplicate) {
            const key = `${sample.from}-${sample.to}`;
            const primaryId = primarySampleMap.get(key);
            const duplicateId = primaryId ? `${primaryId}_CSD` : '';
            return { ...sample, id: duplicateId, pSampleId: primaryId };
        }
        // Remove pSampleId from non-duplicates to avoid stale data
        const { pSampleId, ...rest } = sample;
        return rest as Sample;
    });
  }, []);

  const handleUpdateHoleInfo = (updatedInfo: Partial<DrillHole>) => {
    setDrillHole(currentHole => {
        const oldFirstSampleId = currentHole.firstSampleId;
        const newHole = { ...currentHole, ...updatedInfo };
        const newFirstSampleId = newHole.firstSampleId;

        if ('firstSampleId' in updatedInfo && newFirstSampleId !== oldFirstSampleId) {
            const renumberedSamples = renumberSamples(newHole.samples, newFirstSampleId, newHole.holeId);
            return { ...newHole, samples: renumberedSamples };
        }
        return newHole;
    });
  };

  const modifySamples = useCallback((modifier: (samples: Sample[]) => (Omit<Sample, 'id' | 'uuid'> & { id?: string; uuid?: string })[]) => {
    if (!drillHole) return;
    
    const modifiedRaw = modifier(drillHole.samples);
    const renumbered = renumberSamples(modifiedRaw, drillHole.firstSampleId, drillHole.holeId);

    setDrillHole(currentHole => ({ ...currentHole, samples: renumbered }));
    setSelectedSampleUuids([]);
  }, [drillHole, renumberSamples]);
  
  const selectedSamples = useMemo(() => {
    return drillHole?.samples.filter(s => selectedSampleUuids.includes(s.uuid)) || [];
  }, [drillHole, selectedSampleUuids]);
  
  const handleAddDuplicate = useCallback((targetSample: Sample) => {
    if (!targetSample || targetSample.type !== SampleType.Primary) return;
    
    const hasDuplicate = drillHole?.samples.some(s => 
        s.from === targetSample.from && 
        s.to === targetSample.to && 
        s.type === SampleType.Duplicate
    );
    if (hasDuplicate) return;

    modifySamples(samples => {
      const newDuplicate = { 
        from: targetSample.from, 
        to: targetSample.to, 
        type: SampleType.Duplicate,
        sampleType: targetSample.sampleType,
        sampleMethod: targetSample.sampleMethod,
        assayType: targetSample.assayType || 'Au',
      };
      return [...samples, newDuplicate];
    });
  }, [modifySamples, drillHole]);

  const handleToggleMultiElement = useCallback((targetSample?: Sample) => {
    const samplesToToggle = targetSample ? [targetSample] : selectedSamples;
    if (!drillHole || samplesToToggle.length === 0) return;
    
    const shouldSetToME = samplesToToggle.some(s => s.assayType === 'Au' || !s.assayType);
    const newAssayType = shouldSetToME ? 'ME' : 'Au';

    const affectedIntervals = new Set(samplesToToggle.map(s => `${s.from}-${s.to}`));

    const updatedSamples = drillHole.samples.map(s => {
        const intervalKey = `${s.from}-${s.to}`;
        if ((s.type === SampleType.Primary || s.type === SampleType.Duplicate) && affectedIntervals.has(intervalKey)) {
            return { ...s, assayType: newAssayType };
        }
        return s;
    });

    setDrillHole(currentHole => ({...currentHole, samples: updatedSamples}));
    setSelectedSampleUuids([]);
  }, [drillHole, selectedSamples]);

  const handleDeleteSingleSample = useCallback((sampleToDelete: Sample) => {
    if (!drillHole) return;
    if (sampleToDelete.type === SampleType.Primary) return;

    if (sampleToDelete.type === SampleType.NotSampled) {
        modifySamples(samples => samples.filter(s => s.uuid !== sampleToDelete.uuid)); // For now, just remove, don't backfill.
    } else { // Standard, Blank, Duplicate
        modifySamples(samples => samples.filter(s => s.uuid !== sampleToDelete.uuid));
    }
    setSelectedSampleUuids(prev => prev.filter(uuid => uuid !== sampleToDelete.uuid));
  }, [modifySamples, drillHole]);
  
  const handleAddSample = useCallback((from: number, to: number) => {
    if (!drillHole) return;
    
    const newSample: Omit<Sample, 'id' | 'uuid'> = {
        from,
        to,
        type: SampleType.Primary,
        sampleType: 'CORE-H',
        sampleMethod: 'SAW',
        assayType: 'Au',
    };

    setIsAddingNewSample(true);
    modifySamples(samples => [...samples, newSample]);
  }, [drillHole, modifySamples]);
  
  useEffect(() => {
    if (isAddingNewSample) {
      const timer = setTimeout(() => setIsAddingNewSample(false), 0);
      return () => clearTimeout(timer);
    }
  }, [isAddingNewSample]);
  
  const handleUpdateSample = useCallback((uuid: string, updates: Partial<Sample>) => {
    if (!drillHole) return;

    const finalUpdates = { ...updates };
    if (updates.type === SampleType.NotSampled || updates.type === SampleType.Sampled) {
        finalUpdates.id = ''; // ID will be regenerated by renumberSamples
    }
    
    modifySamples(samples => {
        const newSamples = samples.map(s => s.uuid === uuid ? { ...s, ...finalUpdates } : s)
        // If we change a Not Sampled back to Primary, it won't have an ID yet.
        // renumberSamples inside modifySamples will fix this.
        return newSamples;
    });
  }, [drillHole, modifySamples]);

  const handleUpdateInterval = useCallback((uuid: string, newTo: number) => {
    if (!drillHole) return;

    const samples = [...drillHole.samples];
    const editedSample = samples.find(s => s.uuid === uuid);
    if (!editedSample) return;

    const originalFrom = editedSample.from;
    const originalTo = editedSample.to;
    if (newTo === originalTo) return; // No change

    // --- Validation ---
    if (newTo <= originalFrom) {
        setAlertModalInfo({ isOpen: true, title: "Invalid Interval", message: `The new 'To' depth (${newTo.toFixed(2)}m) must be greater than the 'From' depth (${originalFrom.toFixed(2)}m).` });
        return;
    }

    // Find the next *meaningful* sample interval to validate against.
    // This skips over any zero-length QC samples that are tied to the current sample's end point.
    const nextMeaningfulSample = samples
        .filter(s => s.from > originalTo || (s.from === originalTo && s.to > s.from))
        .sort((a, b) => a.from - b.from)[0];
        
    if (nextMeaningfulSample && newTo >= nextMeaningfulSample.to) {
        setAlertModalInfo({ isOpen: true, title: "Invalid Interval", message: `The new 'To' depth (${newTo.toFixed(2)}m) cannot overlap or pass the next sample interval, which ends at ${nextMeaningfulSample.to.toFixed(2)}m.` });
        return;
    }
    
    if (!nextMeaningfulSample && drillHole.holeDepth && newTo > drillHole.holeDepth) {
        setAlertModalInfo({ isOpen: true, title: "Invalid Interval", message: `The new 'To' depth (${newTo.toFixed(2)}m) cannot exceed the total hole depth of ${drillHole.holeDepth.toFixed(2)}m.` });
        return;
    }

    // --- Update Logic ---
    const updatedSamples = samples.map(s => {
        // Case 1: The edited sample itself.
        if (s.uuid === uuid) {
            return { ...s, to: newTo };
        }
        // Case 2: A duplicate of the edited sample.
        if (s.type === SampleType.Duplicate && s.from === originalFrom) {
            return { ...s, to: newTo };
        }
        // Case 3: A sample that starts where the edited sample ended.
        if (s.from === originalTo) {
            // If it's a zero-length QC sample, it needs to move entirely.
            if (s.to === originalTo) {
                return { ...s, from: newTo, to: newTo };
            }
            // Otherwise, it's a subsequent interval, so just update its start.
            return { ...s, from: newTo };
        }
        // Case 4: No change.
        return s;
    });

    setDrillHole(currentHole => ({ ...currentHole, samples: updatedSamples }));
  }, [drillHole]);
  
  const handleDeleteLastSample = useCallback(() => {
    if (!drillHole || drillHole.samples.length === 0) return;

    modifySamples(samples => {
        const sorted = [...samples].sort((a,b) => a.from - b.from);
        sorted.pop(); // Remove the last sample
        return sorted;
    });
  }, [drillHole, modifySamples]);

  const updateSampleInHole = useCallback((sampleUuid: string, updates: Partial<Sample>) => {
    setDrillHole(currentHole => {
        const holeToUpdate = { ...currentHole };
        holeToUpdate.samples = holeToUpdate.samples.map(s => s.uuid === sampleUuid ? { ...s, ...updates } : s );
        return holeToUpdate;
    });
  }, []);

  const handleToggleSelection = useCallback((uuid: string) => {
    setSelectedSampleUuids(prev => prev.includes(uuid) ? prev.filter(u => u !== uuid) : [...prev, uuid]);
  }, []);

  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportData = () => {
    if (!drillHole) return;

    // New naming convention logic
    const { holeId, samples } = drillHole;
    let from = 0;
    let to = drillHole.holeDepth || 0;

    if (samples && samples.length > 0) {
        const sortedSamples = [...samples].sort((a, b) => a.from - b.from);
        from = sortedSamples[0].from;
        to = sortedSamples[sortedSamples.length - 1].to;
    }
    
    const filename = `${holeId || 'UntitledHole'}_${from.toFixed(2)}_${to.toFixed(2)}_Samples_Export.csv`;


    // --- SAMPLES EXPORT ---
    const sampleHeaders = ['Project Code', 'Hole ID', 'Sampled By', 'Sampled Date', 'Sample ID', 'From (m)', 'To (m)', 'Length (m)', 'Category', 'Assay', 'PSample ID', 'Sample Type', 'Sample Method', 'Std/Blk ID', 'Sample Comments'];
    const project = projects.find(p => p.uuid === drillHole.projectUuid);
    const sampler = samplers.find(s => s.uuid === drillHole.samplerUuid);

    const allSampleRows = drillHole.samples
      .filter(s => s.type !== SampleType.Sampled)
      .map(s => [
      project?.code || '', drillHole.holeId, sampler?.name || '', drillHole.sampledDate, s.id || '', 
      s.from.toFixed(2), s.to.toFixed(2), (s.to - s.from).toFixed(2), s.type, s.assayType || 'Au',
      s.pSampleId || '', s.sampleType || '', s.sampleMethod || '', s.materialName || '', s.comment || ''
    ].join(','));

    if (allSampleRows.length > 0) {
        downloadCsv(filename, [sampleHeaders.join(','), ...allSampleRows].join('\n'));
    }
    setExportModalOpen(false);
  };
  
   const handleClearSamples = useCallback(() => {
    if (!drillHole) return;
    setDrillHole(h => ({...h, samples: []}));
    setSelectedSampleUuids([]);
  }, [drillHole]);

   const handleMarkNotSampled = useCallback((sampleToMark: Sample, reason: string) => {
    if (!drillHole || sampleToMark.type !== SampleType.Primary) return;

    modifySamples(samples =>
        samples.map(s =>
            s.uuid === sampleToMark.uuid
                ? { ...s, type: SampleType.NotSampled, comment: reason }
                : s
        )
    );
  }, [drillHole, modifySamples]);
  
   const handleMarkAlreadySampled = useCallback((sampleToMark: Sample) => {
    if (!drillHole || sampleToMark.type !== SampleType.Primary) return;

    modifySamples(samples =>
        samples.map(s =>
            s.uuid === sampleToMark.uuid
                ? { ...s, type: SampleType.Sampled, comment: 'Interval Already Sampled' }
                : s
        )
    );
  }, [drillHole, modifySamples]);

  const handleInsertQCSample = (targetSample: Sample, qcType: SampleType.Standard | SampleType.Blank, material: Standard | Blank) => {
    if (!drillHole || targetSample.type !== SampleType.Primary) return;

    modifySamples(currentSamples => {
        const newQcSample: Omit<Sample, 'id' | 'uuid'> = {
            from: targetSample.to,
            to: targetSample.to,
            type: qcType,
            materialName: material.name,
            materialUuid: material.uuid,
            assayType: 'Au',
        };
        return [...currentSamples, newQcSample];
    });
  };

  const handleAssignMaterial = (sampleToUpdate: Sample, material: Standard | Blank) => {
    if (!drillHole) return;
    updateSampleInHole(sampleToUpdate.uuid, {
      materialName: material.name,
      materialUuid: material.uuid,
    });
  };
  
  const handleOpenExportModal = () => {
    if (!drillHole) return;

    const hasUnassignedQC = drillHole.samples.some(s =>
        (s.type === SampleType.Standard || s.type === SampleType.Blank) && !s.materialUuid
    );

    if (hasUnassignedQC) {
        setAlertModalInfo({
            isOpen: true,
            title: "Export Blocked",
            message: "Cannot export data. All Standards and Blanks must be assigned before exporting."
        });
        return;
    }

    const errors = getHoleValidationErrors(drillHole);
    if (errors.length > 0) {
        const errorMessages = `Hole "${drillHole.holeId.trim() || `Untitled Hole`}" is missing: ${errors.join(', ')}.`;
        setAlertModalInfo({
            isOpen: true,
            title: "Export Blocked",
            message: `Cannot export data. Please complete all fields in Drillhole Data. ${errorMessages}`
        });
        return;
    }
    
    setExportModalOpen(true);
  };

  return (
    <div className="h-screen bg-slate-100 p-2 sm:p-4 lg:p-6 flex flex-col overflow-hidden">
      <Header view={view} setView={setView} onOpenExportModal={handleOpenExportModal} holeId={drillHole?.holeId} />
      {view === 'admin' ? (
        <AdminPanel 
          standards={standards} setStandards={setStandards} 
          blanks={blanks} setBlanks={setBlanks} 
          projects={projects} setProjects={setProjects} 
          samplers={samplers} setSamplers={setSamplers} 
        />
      ) : (
        <main className="grid grid-cols-1 lg:grid-cols-[191px,1fr] gap-8 flex-grow min-h-0">
          <div className="flex flex-col gap-6 overflow-y-auto pr-2">
            <HoleInfoForm activeHole={drillHole} onUpdate={handleUpdateHoleInfo} projects={projects} samplers={samplers} />
          </div>
          <div className="flex flex-col min-h-0">
                <div className="grid grid-cols-1 xl:grid-cols-[auto,minmax(0,1.5fr)] gap-8 flex-grow min-h-0 grid-rows-[minmax(0,1fr)]">
                    <DrillHoleLog
                        samples={drillHole?.samples || []}
                        holeDepth={drillHole?.holeDepth || 0}
                        selectedSampleUuids={selectedSampleUuids}
                        onToggleSelection={handleToggleSelection}
                        onAddDuplicate={handleAddDuplicate}
                        onDelete={handleDeleteSingleSample}
                        onToggleMultiElement={handleToggleMultiElement}
                        onClearSamples={handleClearSamples}
                        onMarkNotSampled={handleMarkNotSampled}
                        onMarkAlreadySampled={handleMarkAlreadySampled}
                        standards={standards}
                        blanks={blanks}
                        onInsertQCSample={handleInsertQCSample}
                        onAssignMaterial={handleAssignMaterial}
                        isAddingNewSample={isAddingNewSample}
                    />
                    <SampleEntryTable
                      samples={drillHole?.samples || []}
                      onAddSample={handleAddSample}
                      onUpdateSample={handleUpdateSample}
                      onDeleteLastSample={handleDeleteLastSample}
                      onUpdateInterval={handleUpdateInterval}
                      firstSampleId={drillHole?.firstSampleId || ''}
                      holeDepth={drillHole?.holeDepth || 0}
                      startDepth={drillHole?.startDepth || 0}
                      isAddingNewSample={isAddingNewSample}
                    />
                </div>
          </div>
        </main>
      )}
      <footer className="flex-shrink-0 pt-2 text-xs text-slate-500 flex justify-between items-center">
        <p>Created by Sam Ulrich</p>
        <p>Version 2.5 - Manual QC Workflow</p>
      </footer>

      <ExportModal isOpen={isExportModalOpen} onClose={() => setExportModalOpen(false)} drillHole={drillHole} onExport={handleExportData} />
      <AlertModal
        isOpen={alertModalInfo.isOpen}
        onClose={() => setAlertModalInfo({ isOpen: false, title: '', message: '' })}
        title={alertModalInfo.title}
        message={alertModalInfo.message}
      />
    </div>
  );
}

export default App;
