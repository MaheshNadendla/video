import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import useTitle from '../hooks/useTitle';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <div className="page py-24">
      <h1 className="text-4xl font-bold sm:text-5xl">This page doesn't exist</h1>
      <p className="mt-4 max-w-lg text-lg text-muted">The link may be old, or the address may have a typo.</p>
      <Button as={Link} to="/courses" size="lg" className="mt-8">Browse courses</Button>
    </div>
  );
}
