
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { dbService } from '../services/dbService';
import { Page } from '../types';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

const DynamicPage: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const [page, setPage] = useState<Page | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (slug) {
            setLoading(true);
            setError(false);
            dbService.getPageBySlug(slug)
                .then(pageData => {
                    if (pageData && pageData.status === 'published') {
                        setPage(pageData);
                    } else {
                        setError(true);
                    }
                })
                .catch(() => setError(true))
                .finally(() => setLoading(false));
        }
    }, [slug]);

    if (loading) {
        return <div className="p-8 flex justify-center"><Loader2 className="animate-spin h-8 w-8 text-indigo-400" /></div>;
    }

    if (error || !page) {
        return (
            <div className="p-8 text-center">
                <AlertCircle className="mx-auto h-12 w-12 text-red-400 mb-4" />
                <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
                <p className="mt-2 text-gray-400">The page you are looking for does not exist or is not published.</p>
                <Link to="/dashboard" className="mt-4 inline-block bg-gray-800 px-4 py-2 rounded-md text-white hover:bg-gray-700">
                    Back to Dashboard
                </Link>
            </div>
        );
    }

    return (
        <div className="p-8 max-w-4xl mx-auto">
            <Link to="/dashboard" className="flex items-center text-sm text-[#8c78fa] hover:text-[#a08ffa] mb-6">
                <ArrowLeft size={16} className="mr-2" /> Back home
            </Link>
            <article className="prose prose-invert lg:prose-xl max-w-none">
                <h1 className="text-4xl font-extrabold text-white mb-4">{page.title}</h1>
                <div dangerouslySetInnerHTML={{ __html: page.content }} />
            </article>
             <div className="mt-8 pt-4 border-t border-gray-800 text-sm text-gray-500">
                Last updated: {new Date(page.updatedAt).toLocaleDateString()}
            </div>
        </div>
    );
};

export default DynamicPage;
