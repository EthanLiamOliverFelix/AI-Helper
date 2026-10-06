import copy


def updated_config(config, new_name):
    result = copy.deepcopy(config)
    result["name"] = new_name
    return result
