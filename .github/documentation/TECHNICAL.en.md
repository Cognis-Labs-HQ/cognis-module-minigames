# TECHNICAL Authoring Template

[[AUTHOR:TECHNICAL:introduction]] Authoring scaffold for maintainers and integrators. Replace this introduction with the component’s technical scope and ownership boundaries; replace every marked prompt before publishing.

## Interfaces

[[AUTHOR:TECHNICAL:interfaces]] Document actual routes, capabilities and flow contracts: inputs, outputs, authorization and failure behavior. Include API payloads and supported command syntax verified against the implementation.

## Configuration

[[AUTHOR:TECHNICAL:configuration]] List real setting keys, types, defaults, validation, concealed values and persistence across lifecycle changes. If another component owns configuration, identify its exact public contract instead of inventing a settings form.

## Behavior

[[AUTHOR:TECHNICAL:behavior]] Explain initialization, scoped registrations, teardown, storage, transactions, concurrency and caching where relevant. Describe the current behavior and constraints rather than release history.

## Security

[[AUTHOR:TECHNICAL:security]] Describe enforced authentication, authorization, data scope, input limits, secret handling and safe diagnostics. State concrete security limitations and distinguish UI concealment from encryption.

## Reference

[[AUTHOR:TECHNICAL:references]] Link to the owning source files through the repository default branch using `blob/HEAD`, plus schemas and applicable protocol references. Point shared host policy to its owner rather than repeating it.
