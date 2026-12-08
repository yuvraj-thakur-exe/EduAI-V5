# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.





## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { listInstitutes, getUserProfile, listBatches, getTopPerformers, listQuestionsByExam, listMyTestAttempts, listMyMistakes, listMySyllabusTopics, upsertUserProfile, createInstitute } from '@entrancearena/dataconnect';


// Operation ListInstitutes: 
const { data } = await ListInstitutes(dataConnect);

// Operation GetUserProfile: 
const { data } = await GetUserProfile(dataConnect);

// Operation ListBatches:  For variables, look at type ListBatchesVars in ../index.d.ts
const { data } = await ListBatches(dataConnect, listBatchesVars);

// Operation GetTopPerformers:  For variables, look at type GetTopPerformersVars in ../index.d.ts
const { data } = await GetTopPerformers(dataConnect, getTopPerformersVars);

// Operation ListQuestionsByExam:  For variables, look at type ListQuestionsByExamVars in ../index.d.ts
const { data } = await ListQuestionsByExam(dataConnect, listQuestionsByExamVars);

// Operation ListMyTestAttempts: 
const { data } = await ListMyTestAttempts(dataConnect);

// Operation ListMyMistakes: 
const { data } = await ListMyMistakes(dataConnect);

// Operation ListMySyllabusTopics: 
const { data } = await ListMySyllabusTopics(dataConnect);

// Operation UpsertUserProfile:  For variables, look at type UpsertUserProfileVars in ../index.d.ts
const { data } = await UpsertUserProfile(dataConnect, upsertUserProfileVars);

// Operation CreateInstitute:  For variables, look at type CreateInstituteVars in ../index.d.ts
const { data } = await CreateInstitute(dataConnect, createInstituteVars);


```