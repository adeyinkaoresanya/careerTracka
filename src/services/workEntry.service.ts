import { AppError , NotFoundError } from '../lib/errors';
import { getUserPermissions } from './rbac.service';
import { appEvents } from '../lib/events';
import { WORKENTRY_EVENTS } from '../events/workEntry.events';
import { queueEntryForProcessing } from '../queues/workEntry.queue';
import {
  workEntryRepository,
  type ListWorkEntriesOptions,
} from '../repositories/workEntry.repository';
import { professionalRoleRepository } from '../repositories/professionalRole.repository';
import { analysisRepository } from '../repositories/analysis.repository';



export async function createEntry(data: {
  professionalRoleId: string;
  title?: string;
  jobContent: string;
  tools?: string[];
  weekStart: Date;
  weekEnd: Date;
  userId: string;
  correlationId?: string;
}) {

  const professionalRole = await professionalRoleRepository.findByIdForUser(
    data.professionalRoleId,
    data.userId
  );

  if (!professionalRole) {
    throw new NotFoundError('Professional role not found');
  }

  const entry = await workEntryRepository.create({
    userId: data.userId,
    professionalRoleId: data.professionalRoleId,
    title: data.title,
    jobContent: data.jobContent,
    tools: data.tools || [],
    weekStart: data.weekStart,
    weekEnd: data.weekEnd,
  });

 const correlationId = data.correlationId ?? entry.id;

const session = await analysisRepository.createSession(entry.id);

let jobId: string;

try {
  jobId = await queueEntryForProcessing(
    entry.id,
    data.userId,
    session.id,
    correlationId
  );
} catch (error) {
  await analysisRepository.failSession(
    session.id,
    entry.id,
    data.userId,
    error instanceof Error
      ? error.message
      : 'Queue submission failed'
  );

  throw new AppError(
    'We could not queue your analysis. Please try again.',
    500,
    'ANALYSIS_QUEUE_FAILED'
  );
}
  appEvents.emit(WORKENTRY_EVENTS.CREATED, {
    userId: data.userId,
    entryId: entry.id,
    correlationId,
    jobId,
  });

  return {
    entry,
    sessionId: session.id,
    status: session.status,
  };
}

export async function getEntryForUser(entryId: string, userId: string) {
  const entry = await workEntryRepository.findById(entryId, userId);
 
  if (!entry || entry.userId !== userId) {
    throw new NotFoundError('Work entry not found');
  }

  return entry;
}


export async function listEntries(
  userId: string,
  options: ListWorkEntriesOptions
) {
  return workEntryRepository.listForUser(userId, options);
}


export async function deleteEntry(
  entryId: string,
  userId: string
) {
  const entry = await workEntryRepository.findById(entryId, userId);

  if (!entry || entry.deletedAt || entry.userId !== userId) {
    throw new NotFoundError('Work entry not found');
  }

  const deletedEntry = await workEntryRepository.softDelete(entryId, userId);
  appEvents.emit(WORKENTRY_EVENTS.DELETED, {
    deletedBy: userId,
    entryId: deletedEntry.id,
  });

  // return deletedEntry;
   return {
    message: 'Work entry deleted successfully',
  };
}

export async function updateEntry(
  entryId: string,
  userId: string,
  data: {
    professionalRoleId?: string;
    title?: string;
    jobContent?: string;
    tools?: string[];
    weekStart?: Date;
    weekEnd?: Date;
    objective?: string;
    outcome?: string;
    supportingEvidence?: string;
  }
) {
  const entry = await workEntryRepository.findById(entryId, userId);

  if (!entry || entry.deletedAt || entry.userId !== userId) {
    throw new NotFoundError('Work entry not found');
  }

  if (data.professionalRoleId) {
    const professionalRole = await professionalRoleRepository.findByIdForUser(
      data.professionalRoleId,
      userId
    );

    if (!professionalRole) {
      throw new NotFoundError('Professional role not found');
    }
  }

  const { professionalRoleId, ...rest } = data;

  return workEntryRepository.update(entryId, userId, {
    ...rest,
    ...(professionalRoleId && {
      professionalRole: {
        connect: { id: professionalRoleId }
      }
    })
  });
}

// export async function updateEntry(
//   entryId: string,
//   userId: string,
//   data: {
//     professionalRoleId?: string;
//     title?: string;
//     jobContent?: string;
//     tools?: string[];
//     weekStart?: Date;
//     weekEnd?: Date;
//     objective?: string;
//     outcome?: string;
//     supportingEvidence?: string;
//   }
// ) {
//   const entry = await workEntryRepository.findById(entryId, userId);
//   if (!entry || entry.deletedAt || entry.userId !== userId) {
//     throw new NotFoundError('Work entry not found');
//   }

//   if (data.professionalRoleId) {
//     const professionalRole = await professionalRoleRepository.findByIdForUser(
//       data.professionalRoleId,
//       userId
//     );
//     if (!professionalRole) throw new NotFoundError('Professional role not found');
//   }

//   return workEntryRepository.update(entryId, userId, data);
// }

// export async function getDocumentProcessingStatus(
//   documentId: string,
//   userId: string
// ) {
//   const doc = await documentRepository.findStatusById(documentId);

//   if (!doc || doc.deletedAt || doc.userId !== userId) {
//     throw new NotFoundError('Document not found');
//   }

//   const jobs = await documentQueue.getJobs(['active', 'waiting']);
//   const activeJob = jobs.find((job) => job.data.documentId === documentId);

//   return {
//     status: doc.status,
//     error: doc.error,
//     progress: activeJob ? await activeJob.progress : null,
//   };
// }
