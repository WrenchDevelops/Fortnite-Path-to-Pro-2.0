# Local search embedding model

This directory contains the quantized ONNX weights and tokenizer for [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), revision `751bff37182d3f1213fa05d7196b954e230abad9`, distributed under Apache-2.0. The model is loaded locally; runtime downloads are disabled. The `search:index` command performs one reconciliation, while `search:watch` performs an initial reconciliation and watches Firestore course and caption changes. The watch process must run continuously outside Vercel Functions. Deploy the `masterclassSearchSegments` vector index before enabling semantic queries.

The index contains restricted transcript and note text, tokens, embeddings, and identifiers. It must remain server-only. Search results are still checked against course visibility and the viewer's course entitlement. Firestore's indexed vectors and query embeddings are not a substitute for securing the underlying video storage. Do not deploy the local Firestore rules until existing writers and readers are audited.


## Deployment prerequisites

- Build and deploy the vector index in `firestore.indexes.json`; allow it to become ready before relying on semantic results.
- Run `Dockerfile.search-worker` as a continuously running service with the Firebase project ID and server-only `FIREBASE_SERVICE_ACCOUNT_JSON` (or application default credentials). The worker's account needs access to course, caption, and search-index collections. It must have permission to use Firestore listeners and transactions. Restart it after deploy; its first pass reconciles changes made while offline.
- Provide `NEXT_PUBLIC_FIREBASE_PROJECT_ID` and server-only Firebase Admin credentials to the Vercel environment. Model files and Linux native dependencies are included in the search function trace. No inference API key is needed.
- The index holds paid text. Preserve the deny-by-default client rule and restrict server IAM. Query-result caching lasts 30 seconds, while entitlement checks run for every request.
- Existing paid video objects are public; they must be migrated to private storage with authorized delivery before the application can claim video access is secure. Do not deploy the rules until the impact on other Firestore clients is verified.

A reconciliation publishes `searchSystem/index-status`; searches display an availability warning if the index is missing, being rebuilt, or either retrieval path fails. Keyword retrieval continues when the vector index or model is unavailable. Never cache entitlement decisions with query results.
