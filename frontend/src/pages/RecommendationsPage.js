import React, { useCallback, useEffect, useState } from 'react';
import { fetchRecommendations } from '../services/intelligenceService';
import PageHeader from '../components/PageHeader';
import CurrencySelect from '../components/CurrencySelect';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import RecommendationCard from '../components/RecommendationCard';

export default function RecommendationsPage() {
  const [currency, setCurrency] = useState('INR');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchRecommendations({ currency });
      setItems(data || []);
    } catch (err) {
      setError(err.message || 'Failed to generate recommendations.');
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  return (
    <div>
      <PageHeader
        title="Smart Recommendations"
        subtitle="Data-driven spending & budget insights computed directly from your historical transactions."
        actions={
          <div style={{ width: 100 }}>
            <CurrencySelect value={currency} onChange={setCurrency} />
          </div>
        }
      />

      <ErrorState message={error} onRetry={loadRecommendations} onDismiss={() => setError('')} />

      {loading ? (
        <div className="card">
          <LoadingSkeleton rows={4} columns={2} />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No recommendations generated yet"
            description="Record transactions across multiple categories or set monthly budgets to receive tailored recommendations."
          />
        </div>
      ) : (
        <div className="cards-grid">
          {items.map((item) => (
            <RecommendationCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
