import React from 'react';
import { CheckCircleIcon, NoSymbolIcon, PencilSquareIcon, TrashIcon } from './icons';

const InstructionsPanel: React.FC = () => {
    const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
        <div className="mb-8">
            <h3 className="text-xl font-bold text-slate-800 border-b-2 border-sky-200 pb-2 mb-4">{title}</h3>
            <div className="prose prose-sm max-w-none text-slate-600">{children}</div>
        </div>
    );

    const Step: React.FC<{ num: number; title: string; children: React.ReactNode }> = ({ num, title, children }) => (
        <div className="flex gap-4 mb-4">
            <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 bg-sky-600 text-white font-bold rounded-full">{num}</div>
            <div>
                <h4 className="font-bold text-slate-700">{title}</h4>
                <p>{children}</p>
            </div>
        </div>
    );

    return (
        <div className="bg-white p-6 rounded-lg shadow-md max-w-4xl mx-auto">
            <h2 className="text-2xl font-bold text-slate-700 mb-2">User Guide & Best Practices</h2>
            <p className="text-sm text-slate-500 mb-8">This application is designed for rapid, manual drillhole logging with a powerful and intuitive interface.</p>

            <Section title="One-Time Setup">
                <p>Before you start logging, take a moment to configure your project details. This only needs to be done once.</p>
                <Step num={1} title="Navigate to Admin">
                    Click the <strong>Admin</strong> button in the top-right corner of the header.
                </Step>
                 <Step num={2} title="Define Your Lists">
                    Under the <strong>Project Setup</strong> tab, add all your Projects, Samplers, Standards, and Blanks. This will populate the dropdowns and menus in the logger, saving you time later.
                </Step>
            </Section>
            
            <Section title="Standard Logging Workflow">
                <p>Follow these steps for an efficient and error-free logging session for each new drillhole.</p>
                <Step num={1} title="Enter Hole Details">
                    Switch back to the <strong>Logger</strong> view. Completely fill out all fields in the <strong>Drillhole Data</strong> card. This information is critical for sample numbering and data export. The sample entry table will remain locked until this is complete.
                </Step>
                <Step num={2} title="Add Primary Samples">
                    In the <strong>Sample Entry</strong> table at the bottom right, start typing the 'To' depth for your first sample in the "Next Sample..." row. The 'From' depth is automatically populated. Press <strong>Enter</strong> or click away to add the sample. Continue this process to log all primary samples.
                </Step>
                <Step num={3} title="Use the Graphical Log for All Other Actions">
                    The <strong>Graphical Log</strong> is your primary tool for modifying the log. <strong>Right-click</strong> on any sample to open a context menu with powerful actions. This is the fastest way to insert QC, mark gaps, and make adjustments.
                </Step>
                 <Step num={4} title="Review & Export">
                    Review your work in both the Graphical Log and Sample Entry table. Once you are satisfied, click the <strong>Export Data</strong> button in the header to download your CSV files.
                </Step>
            </Section>

            <Section title="Key Features & Actions">
                 <h4 className="font-bold text-slate-700">The Right-Click Context Menu</h4>
                 <p>The context menu in the <strong>Graphical Log</strong> is your most important tool. Right-clicking a sample allows you to:</p>
                 <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><strong>Add Duplicate:</strong> Creates a field duplicate for a primary sample.</li>
                    <li><strong>Insert Standard / Insert Blank:</strong> Inserts a new zero-length Standard or Blank at the end of the selected primary sample's interval, automatically shifting subsequent samples.</li>
                    <li><strong>Set Assay to ME/Au:</strong> Toggles the assay type for a primary sample and any associated duplicates.</li>
                    <li><strong>Mark as Not Sampled:</strong> Changes a primary sample into a 'Not Sampled' interval.</li>
                    <li><strong>Already Sampled:</strong> <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-0.5 rounded-full">NEW</span> Marks a primary interval as having been previously sampled.</li>
                    <li><strong>Delete Sample:</strong> Deletes non-primary samples (Duplicates, Standards, Blanks).</li>
                 </ul>

                <h4 className="font-bold text-slate-700 mt-4 flex items-center gap-2"><PencilSquareIcon className="w-5 h-5"/> Smart Interval Editing</h4>
                <p>Quickly correct logging errors without deleting and re-entering samples. This feature is available in the <strong>Sample Entry</strong> table.</p>
                <ul className="list-disc list-inside mt-2 space-y-1">
                    <li><strong>How to Edit:</strong> Click on the value in the <strong>To (m)</strong> column for any sample (except zero-length QC samples). An input field will appear.</li>
                    <li><strong>Save Changes:</strong> Type the new depth and press <strong>Enter</strong> or click away from the input field.</li>
                    <li><strong>Automatic Adjustments:</strong> When you save a change, the application intelligently updates the log:
                        <ul className="list-['-_'] list-inside ml-4 mt-1">
                            <li>The <strong>From (m)</strong> depth of the next sample is automatically adjusted.</li>
                            <li>Any associated <strong>Duplicates</strong> are updated to match the new interval.</li>
                            <li>Any adjacent <strong>Standards</strong> or <strong>Blanks</strong> will move with the edited sample's new end point.</li>
                        </ul>
                    </li>
                    <li><strong>Validation:</strong> The system prevents invalid entries, such as overlaps or a 'To' depth smaller than its 'From' depth.</li>
                </ul>

                <h4 className="font-bold text-slate-700 mt-4">"Not Sampled" vs. "Already Sampled"</h4>
                <p>It's important to understand the distinction between these two categories:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
                     <div className="border rounded-lg p-4 bg-slate-50">
                        <h5 className="font-bold text-slate-800 flex items-center gap-2"><NoSymbolIcon className="w-5 h-5"/> Not Sampled</h5>
                        <p>Use this for intervals where no sample was taken or recovered (e.g., voids, stopes, lost core). These intervals <strong>are included</strong> in the data export with a special `NS_...` ID to explicitly account for the gap in your database.</p>
                     </div>
                      <div className="border rounded-lg p-4 bg-slate-50">
                         <h5 className="font-bold text-slate-800 flex items-center gap-2"><CheckCircleIcon className="w-5 h-5"/> Already Sampled</h5>
                         <p>Use this for intervals that have been logged previously and exist in your database. Marking an interval this way serves as a visual placeholder in the log but crucially, these intervals <strong>are excluded</strong> from the data export to prevent creating duplicate, overlapping records.</p>
                     </div>
                 </div>

                <h4 className="font-bold text-slate-700 mt-4">Data Management</h4>
                <p>To quickly remove all samples from the currently active hole, click the trash can (<TrashIcon className="w-4 h-4 inline-block" />) icon located next to the "Graphical Log" title.</p>
                
                <h4 className="font-bold text-slate-700 mt-4">Troubleshooting</h4>
                <p className="font-semibold">"Why can't I export my data?"</p>
                <p>The export button will be disabled or show an error if certain conditions aren't met. Check for two common issues:</p>
                <ol className="list-decimal list-inside">
                    <li><strong>Incomplete Drillhole Data:</strong> Ensure every field in the "Drillhole Data" card is filled out correctly.</li>
                    <li><strong>Unassigned QC Samples:</strong> Scan the Graphical Log for any Standards or Blanks that still say 'SELECT STD' or 'SELECT BLK'. You must assign a specific material to every QC sample before you can export.</li>
                </ol>
            </Section>
        </div>
    );
};

export default InstructionsPanel;