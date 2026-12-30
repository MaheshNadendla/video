import { EventEmitter } from 'events';

// ==========================================
// IN-MEMORY JOB QUEUE SERVICE
// Lightweight replacement for Bull/Redis
// Can be swapped to Bull when Redis is available
// ==========================================

class JobQueue extends EventEmitter {
  constructor(name, concurrency = 2) {
    super();
    this.name = name;
    this.concurrency = concurrency;
    this.jobs = new Map();
    this.activeCount = 0;
    this.pendingJobs = [];
    this.processor = null;
    this.jobIdCounter = 0;
  }

  process(handler) {
    this.processor = handler;
  }

  async add(data, opts = {}) {
    const jobId = ++this.jobIdCounter;
    const job = {
      id: jobId,
      data,
      status: 'pending',
      progress: 0,
      result: null,
      error: null,
      attempts: 0,
      maxAttempts: opts.attempts || 3,
      createdAt: new Date()
    };

    this.jobs.set(jobId, job);
    this.pendingJobs.push(job);
    this.emit('added', job);

    // Process next job if capacity available
    this._processNext();
    return job;
  }

  async _processNext() {
    if (this.activeCount >= this.concurrency || this.pendingJobs.length === 0) return;
    if (!this.processor) return;

    const job = this.pendingJobs.shift();
    this.activeCount++;
    job.status = 'active';

    const jobProxy = {
      id: job.id,
      data: job.data,
      progress: (pct) => {
        job.progress = pct;
        this.emit('progress', job, pct);
      }
    };

    try {
      job.result = await this.processor(jobProxy);
      job.status = 'completed';
      this.emit('completed', job, job.result);
    } catch (err) {
      job.attempts++;
      job.error = err.message;
      if (job.attempts < job.maxAttempts) {
        job.status = 'pending';
        this.pendingJobs.push(job);
        console.log(`🔄 Retrying job ${job.id} (attempt ${job.attempts + 1}/${job.maxAttempts})`);
      } else {
        job.status = 'failed';
        this.emit('failed', job, err);
      }
    } finally {
      this.activeCount--;
      this._processNext();
    }
  }

  getJob(id) {
    return this.jobs.get(id);
  }

  getStats() {
    let pending = 0, active = 0, completed = 0, failed = 0;
    for (const job of this.jobs.values()) {
      if (job.status === 'pending') pending++;
      else if (job.status === 'active') active++;
      else if (job.status === 'completed') completed++;
      else if (job.status === 'failed') failed++;
    }
    return { pending, active, completed, failed, total: this.jobs.size };
  }
}

// Singleton video processing queue
const videoQueue = new JobQueue('video-processing', 1);

export { videoQueue, JobQueue };
export default videoQueue;
