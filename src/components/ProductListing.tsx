import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, Timestamp, addDoc, collection } from 'firebase/firestore';
import { db, storage, auth } from '../firebase';
import { useAuth, handleFirestoreError } from '../App';
import { OperationType } from '../types';
import { toast } from 'sonner';
import { Upload, CheckCircle, Loader2, Image as ImageIcon, X } from 'lucide-react';
import { motion } from 'motion/react';

export default function ProductListing({ onClose }: { onClose: () => void }) {
  const { user, profile } = useAuth();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Vegetable');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('kg');
  const [price, setPrice] = useState('');
  const [district, setDistrict] = useState(profile?.district || '');
  const [upazila, setUpazila] = useState(profile?.upazila || '');
  const [images, setImages] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleUpload = async () => {
    if (!user || !name || !quantity || !price) return;
    setSubmitting(true);
    try {
      const imageUrls: string[] = [];
      for (const image of images) {
        const imageRef = ref(storage, `products/${user.uid}/${Date.now()}_${image.name}`);
        await uploadBytes(imageRef, image);
        const url = await getDownloadURL(imageRef);
        imageUrls.push(url);
      }

      await addDoc(collection(db, 'products'), {
        farmer_id: user.uid,
        product_name: name,
        category,
        quantity: Number(quantity),
        unit,
        price_per_unit: Number(price),
        district,
        upazila,
        harvest_date: Timestamp.now(), // Simplified
        status: 'active',
        image_urls: imageUrls,
        created_at: Timestamp.now()
      });

      toast.success("Product listed successfully!");
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'products');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <motion.div 
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 overflow-y-auto max-h-[90vh]"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">List New Product</h2>
          <button onClick={onClose} className="p-2 bg-gray-100 rounded-full">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Product Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
              placeholder="e.g. Fresh Potatoes"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Category</label>
              <select 
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
              >
                <option>Vegetable</option>
                <option>Fruit</option>
                <option>Grain</option>
                <option>Livestock</option>
                <option>Dairy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Unit</label>
              <select 
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
              >
                <option>kg</option>
                <option>quintal</option>
                <option>maund</option>
                <option>dozen</option>
                <option>piece</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Quantity</label>
              <input 
                type="number" 
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Price per Unit (৳)</label>
              <input 
                type="number" 
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Product Images</label>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((img, i) => (
                <div key={i} className="w-20 h-20 bg-gray-100 rounded-xl relative flex-shrink-0">
                  <img src={URL.createObjectURL(img)} className="w-full h-full object-cover rounded-xl" alt="Preview" />
                  <button 
                    onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-1 shadow-lg"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <label className="w-20 h-20 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center cursor-pointer flex-shrink-0">
                <Upload className="w-6 h-6 text-gray-300" />
                <input 
                  type="file" 
                  multiple 
                  accept="image/*" 
                  className="hidden" 
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setImages([...images, ...files]);
                  }}
                />
              </label>
            </div>
          </div>

          <button 
            onClick={handleUpload}
            disabled={submitting || !name || !quantity || !price}
            className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-green-100 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Publish Listing"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
