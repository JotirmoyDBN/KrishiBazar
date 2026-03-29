import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, Timestamp, addDoc, collection } from 'firebase/firestore';
import { db, storage, auth } from '../firebase';
import { useAuth, handleFirestoreError } from '../App';
import { OperationType } from '../types';
import { toast } from 'sonner';
import { Upload, CheckCircle, Loader2, Image as ImageIcon } from 'lucide-react';
import { motion } from 'motion/react';

export default function NIDVerification() {
  const { user, profile, refreshProfile } = useAuth();
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [backImage, setBackImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleUpload = async () => {
    if (!user || !frontImage || !backImage) return;
    setSubmitting(true);
    try {
      // Upload front
      const frontRef = ref(storage, `nids/${user.uid}/front_${Date.now()}`);
      await uploadBytes(frontRef, frontImage);
      const frontUrl = await getDownloadURL(frontRef);

      // Upload back
      const backRef = ref(storage, `nids/${user.uid}/back_${Date.now()}`);
      await uploadBytes(backRef, backImage);
      const backUrl = await getDownloadURL(backRef);

      // Create verification doc
      await addDoc(collection(db, 'nid_verifications'), {
        user_id: user.uid,
        nid_front_url: frontUrl,
        nid_back_url: backUrl,
        status: 'pending',
        created_at: Timestamp.now()
      });

      setSubmitted(true);
      toast.success("NID submitted for verification. Admin will review it within 24 hours.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'nid_verifications');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="bg-white p-8 rounded-3xl text-center space-y-4">
        <div className="bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-10 h-10 text-green-600" />
        </div>
        <h3 className="text-2xl font-bold">Submission Received</h3>
        <p className="text-gray-500">Our team is reviewing your documents. You'll be notified once verified.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-gray-100">
        <h3 className="text-xl font-bold mb-2">NID Verification</h3>
        <p className="text-gray-500 text-sm mb-6">Please upload clear photos of both sides of your National ID card.</p>

        <div className="grid gap-4">
          <ImageUpload 
            label="NID Front Side" 
            onSelect={setFrontImage} 
            preview={frontImage ? URL.createObjectURL(frontImage) : null} 
          />
          <ImageUpload 
            label="NID Back Side" 
            onSelect={setBackImage} 
            preview={backImage ? URL.createObjectURL(backImage) : null} 
          />
        </div>

        <button 
          onClick={handleUpload}
          disabled={submitting || !frontImage || !backImage}
          className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold mt-8 shadow-lg shadow-green-100 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Submit for Verification"}
        </button>
      </div>
    </div>
  );
}

function ImageUpload({ label, onSelect, preview }: { label: string, onSelect: (f: File) => void, preview: string | null }) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">{label}</label>
      <div className="relative h-40 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center overflow-hidden group">
        {preview ? (
          <>
            <img src={preview} className="w-full h-full object-cover" alt="Preview" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Upload className="w-8 h-8 text-white" />
            </div>
          </>
        ) : (
          <>
            <ImageIcon className="w-8 h-8 text-gray-300 mb-2" />
            <span className="text-xs text-gray-400 font-medium">Tap to upload</span>
          </>
        )}
        <input 
          type="file" 
          accept="image/*" 
          className="absolute inset-0 opacity-0 cursor-pointer" 
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelect(file);
          }}
        />
      </div>
    </div>
  );
}
